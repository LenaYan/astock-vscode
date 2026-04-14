export interface StockQuote {
  code: string;          // 完整代码，如 "sh600519"
  name: string;          // 股票名称，如 "贵州茅台"
  currentPrice: number;
  change: number;        // 涨跌额
  changePercent: number; // 涨跌幅，如 2.35 表示 +2.35%
  updatedAt: number;     // Date.now()
}
