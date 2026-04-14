import { StockItem } from '../src/StockItem';
import { ThemeIcon, ThemeColor } from '../src/__mocks__/vscode';
import { StockQuote } from '../src/types';

const makeQuote = (overrides: Partial<StockQuote> = {}): StockQuote => ({
  code: 'sh600519',
  name: 'Kweichow Moutai',
  currentPrice: 1720.0,
  change: 22.0,
  changePercent: 1.2956,
  updatedAt: 1713100000000,
  ...overrides,
});

describe('StockItem with quote data', () => {
  it('uses the stock name as the label', () => {
    const item = new StockItem(makeQuote(), 'sh600519', 'redGreen');
    expect(item.label).toBe('Kweichow Moutai');
  });

  it('includes current price and signed change percent in the description', () => {
    const item = new StockItem(makeQuote(), 'sh600519', 'redGreen');
    expect(item.description).toContain('1720.00');
    expect(item.description).toContain('+1.30%');
  });

  it('uses a red icon for gains in redGreen mode', () => {
    const item = new StockItem(makeQuote({ changePercent: 1.5 }), 'sh600519', 'redGreen');
    expect(item.iconPath).toBeInstanceOf(ThemeIcon);
    expect((item.iconPath as ThemeIcon).color).toBeInstanceOf(ThemeColor);
    expect(((item.iconPath as ThemeIcon).color as ThemeColor).id).toBe('charts.red');
  });

  it('uses a green icon for losses in redGreen mode', () => {
    const item = new StockItem(makeQuote({ changePercent: -1.5 }), 'sh600519', 'redGreen');
    expect(((item.iconPath as ThemeIcon).color as ThemeColor).id).toBe('charts.green');
  });

  it('uses a gray icon for flat movement in redGreen mode', () => {
    const item = new StockItem(makeQuote({ changePercent: 0 }), 'sh600519', 'redGreen');
    expect(((item.iconPath as ThemeIcon).color as ThemeColor).id).toBe('disabledForeground');
  });

  it('does not set iconPath in plain mode', () => {
    const item = new StockItem(makeQuote(), 'sh600519', 'plain');
    expect(item.iconPath).toBeUndefined();
  });

  it('shows a negative sign in the description for losses', () => {
    const item = new StockItem(makeQuote({ changePercent: -0.5 }), 'sh600519', 'redGreen');
    expect(item.description).toContain('-0.50%');
  });

  it('sets contextValue to stock', () => {
    const item = new StockItem(makeQuote(), 'sh600519', 'redGreen');
    expect(item.contextValue).toBe('stock');
  });
});

describe('StockItem without quote data', () => {
  it('uses the code as the label', () => {
    const item = new StockItem(null, 'sh600519', 'redGreen');
    expect(item.label).toBe('sh600519');
  });

  it('uses -- as the description', () => {
    const item = new StockItem(null, 'sh600519', 'redGreen');
    expect(item.description).toBe('--');
  });

  it('does not set iconPath', () => {
    const item = new StockItem(null, 'sh600519', 'redGreen');
    expect(item.iconPath).toBeUndefined();
  });
});
