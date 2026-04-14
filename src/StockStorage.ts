import * as vscode from 'vscode';

const WATCHLIST_KEY = 'astock.watchlist';

const DEFAULT_WATCHLIST = [
  'sh600519', // 贵州茅台
  'sz000858', // 五粮液
  'sz300750', // 宁德时代
];

export class StockStorage {
  constructor(private readonly context: vscode.ExtensionContext) {}

  getWatchlist(): string[] {
    return this.context.globalState.get<string[]>(
      WATCHLIST_KEY,
      DEFAULT_WATCHLIST
    );
  }

  async add(code: string): Promise<void> {
    const list = this.getWatchlist();
    if (list.includes(code)) return;
    await this.context.globalState.update(WATCHLIST_KEY, [...list, code]);
  }

  async remove(code: string): Promise<void> {
    const list = this.getWatchlist().filter((c) => c !== code);
    await this.context.globalState.update(WATCHLIST_KEY, list);
  }

  async reorder(codes: string[]): Promise<void> {
    await this.context.globalState.update(WATCHLIST_KEY, codes);
  }

  has(code: string): boolean {
    return this.getWatchlist().includes(code);
  }
}
