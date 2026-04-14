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
        prompt: '输入股票代码，如 600519 或 sh600519',
        placeHolder: '600519',
      });
      if (!input) return;

      const code = normalizeCode(input);
      if (!code) {
        vscode.window.showErrorMessage(
          '无效的股票代码：请输入 6 位数字代码（如 600519）或带市场前缀的代码（如 sh600519、sz000858、bj430047）'
        );
        return;
      }

      if (storage.has(code)) {
        vscode.window.showWarningMessage(`${code} 已在自选列表中`);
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
