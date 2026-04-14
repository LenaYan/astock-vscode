import * as vscode from 'vscode';
import { StockTreeProvider } from './StockTreeProvider';
import { StockStorage } from './StockStorage';
import { normalizeCode } from './StockService';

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
      const input = await vscode.window.showInputBox({
        prompt: 'Enter a stock code, for example 600519 or sh600519',
        placeHolder: '600519',
      });
      if (!input) return;

      const code = normalizeCode(input);
      if (!code) {
        vscode.window.showErrorMessage(
          'Invalid stock code. Enter a 6-digit code such as 600519, or a market-prefixed code such as sh600519, sz000858, or bj430047.'
        );
        return;
      }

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
