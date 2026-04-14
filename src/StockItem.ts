import * as vscode from 'vscode';
import { StockQuote } from './types';

export class StockItem extends vscode.TreeItem {
  constructor(
    public readonly quote: StockQuote | null,
    public readonly code: string,
    colorTheme: 'redGreen' | 'plain'
  ) {
    super(
      quote?.name ?? code,
      vscode.TreeItemCollapsibleState.None
    );

    this.contextValue = 'stock';

    if (quote) {
      const sign = quote.changePercent >= 0 ? '+' : '';
      this.description = `${quote.currentPrice.toFixed(2)}  ${sign}${quote.changePercent.toFixed(2)}%`;
      this.tooltip = new vscode.MarkdownString(
        `**${quote.name}** (${code})\n\n` +
        `当前价：${quote.currentPrice.toFixed(2)}\n\n` +
        `涨跌幅：${sign}${quote.changePercent.toFixed(2)}%\n\n` +
        `更新：${new Date(quote.updatedAt).toLocaleTimeString()}`
      );

      if (colorTheme === 'redGreen') {
        let colorId: string;
        if (quote.changePercent > 0) {
          colorId = 'charts.red';
        } else if (quote.changePercent < 0) {
          colorId = 'charts.green';
        } else {
          colorId = 'disabledForeground';
        }
        this.iconPath = new vscode.ThemeIcon(
          'circle-filled',
          new vscode.ThemeColor(colorId)
        );
      }
    } else {
      this.description = '--';
      this.tooltip = `${code}\n未获取到数据`;
    }
  }
}
