export interface StockQuote {
  code: string;          // Full code, for example "sh600519"
  name: string;          // Stock name, for example "Kweichow Moutai"
  currentPrice: number;
  change: number;        // Absolute price change
  changePercent: number; // Percentage change, for example 2.35 means +2.35%
  updatedAt: number;     // Date.now()
}

export interface StockSuggestion {
  code: string;   // Full code with market prefix, such as sh600519
  name: string;   // Display name from suggest API
  pinyin: string; // Pinyin or abbreviation from suggest API
}
