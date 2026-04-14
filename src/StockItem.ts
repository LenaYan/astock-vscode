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
        `Current: ${quote.currentPrice.toFixed(2)}\n\n` +
        `Change: ${sign}${quote.changePercent.toFixed(2)}%\n\n` +
        `Updated: ${new Date(quote.updatedAt).toLocaleTimeString()}`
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
      this.tooltip = `${code}\nNo data available`;
    }
  }
}
