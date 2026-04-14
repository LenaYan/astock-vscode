import * as vscode from 'vscode';
import { StockItem } from './StockItem';
import { StockStorage } from './StockStorage';
import { StockQuote } from './types';
import { fetchQuotes } from './StockService';

const DRAG_MIME = 'application/vnd.astock.code';

export class StockTreeProvider
  implements
    vscode.TreeDataProvider<StockItem>,
    vscode.TreeDragAndDropController<StockItem>
{
  readonly dropMimeTypes = [DRAG_MIME];
  readonly dragMimeTypes = [DRAG_MIME];

  private readonly _onDidChangeTreeData =
    new vscode.EventEmitter<StockItem | undefined | null>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private cache = new Map<string, StockQuote>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private cancelled = false;

  constructor(private readonly storage: StockStorage) {}

  getTreeItem(element: StockItem): vscode.TreeItem {
    return element;
  }

  getChildren(_element?: StockItem): StockItem[] {
    const theme = vscode.workspace
      .getConfiguration('astock')
      .get<string>('colorTheme', 'redGreen') as 'redGreen' | 'plain';

    return this.storage
      .getWatchlist()
      .map(
        (code) =>
          new StockItem(this.cache.get(code) ?? null, code, theme)
      );
  }

  async refresh(): Promise<void> {
    await Promise.resolve(); // yield so stopAutoRefresh() can cancel before fetching
    const codes = this.storage.getWatchlist();
    if (codes.length > 0 && !this.cancelled) {
      const quotes = await fetchQuotes(codes);
      quotes.forEach((quote, code) => this.cache.set(code, quote));
    }
    if (!this.cancelled) {
      this._onDidChangeTreeData.fire(undefined);
    }
  }

  startAutoRefresh(): void {
    this.stopAutoRefresh();
    this.cancelled = false;
    void this.refresh();
    this.timer = setInterval(() => void this.refresh(), 5000);
  }

  stopAutoRefresh(): void {
    this.cancelled = true;
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  handleDrag(
    source: readonly StockItem[],
    dataTransfer: vscode.DataTransfer
  ): void {
    dataTransfer.set(
      DRAG_MIME,
      new vscode.DataTransferItem(source.map((i) => i.code))
    );
  }

  async handleDrop(
    target: StockItem | undefined,
    dataTransfer: vscode.DataTransfer
  ): Promise<void> {
    const transferItem = dataTransfer.get(DRAG_MIME);
    if (!transferItem) return;
    const draggedCodes: string[] = transferItem.value as string[];
    const list = this.storage.getWatchlist();
    const filtered = list.filter((c) => !draggedCodes.includes(c));
    let insertIdx = target ? filtered.indexOf(target.code) : filtered.length;
    if (insertIdx < 0) insertIdx = filtered.length;
    const newList = [
      ...filtered.slice(0, insertIdx),
      ...draggedCodes,
      ...filtered.slice(insertIdx),
    ];
    await this.storage.reorder(newList);
    this._onDidChangeTreeData.fire(undefined);
  }
}
