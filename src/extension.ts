import * as vscode from 'vscode';
import { StockTreeProvider } from './StockTreeProvider';
import { StockStorage } from './StockStorage';
import { fetchSuggestions, normalizeCode } from './StockService';

export function activate(context: vscode.ExtensionContext): void {
  const storage = new StockStorage(context);
  const provider = new StockTreeProvider(storage);

  const treeView = vscode.window.createTreeView('astockWatcher', {
    treeDataProvider: provider,
    dragAndDropController: provider,
    canSelectMany: false,
  });

  provider.startAutoRefresh();

  context.subscriptions.push(treeView);

  context.subscriptions.push(
    vscode.commands.registerCommand('astock.addStock', async () => {
      type PickItem = vscode.QuickPickItem & { code: string };
      const pick = vscode.window.createQuickPick<PickItem>();
      pick.placeholder = '600519 / 茅台 / maotai';
      pick.title = 'Add Stock — type a code, Chinese name, or pinyin';

      let debounceTimer: ReturnType<typeof setTimeout> | undefined;

      const selected = await new Promise<PickItem | undefined>((resolve) => {
        pick.onDidChangeValue((value) => {
          const trimmed = value.trim();
          if (!trimmed) {
            pick.items = [];
            return;
          }

          const direct = normalizeCode(trimmed);
          if (direct) {
            pick.items = [{ label: direct, description: 'direct code', code: direct }];
            return;
          }

          pick.busy = true;
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            void fetchSuggestions(trimmed).then((suggestions) => {
              pick.items = suggestions.map((s) => ({
                label: s.name,
                description: `${s.code}${s.pinyin ? '  ' + s.pinyin : ''}`,
                code: s.code,
              }));
              pick.busy = false;
            });
          }, 300);
        });

        pick.onDidAccept(() => {
          resolve(pick.selectedItems[0] as PickItem | undefined);
          pick.hide();
        });

        pick.onDidHide(() => {
          if (debounceTimer) clearTimeout(debounceTimer);
          resolve(undefined);
          pick.dispose();
        });

        pick.show();
      });

      if (!selected?.code) return;

      const code = selected.code;
      if (storage.has(code)) {
        vscode.window.showWarningMessage(`${code} is already in the watchlist`);
        return;
      }

      await storage.add(code);
      void provider.refresh();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'astock.removeStock',
      async (item: { code: string }) => {
        await storage.remove(item.code);
        void provider.refresh();
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('astock.refresh', () => {
      void provider.refresh();
    })
  );

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('astock.colorTheme')) {
        void provider.refresh();
      }
    })
  );

  context.subscriptions.push({
    dispose: () => provider.stopAutoRefresh(),
  });
}

export function deactivate(): void {}
