import { StockItem } from '../src/StockItem';
import { ThemeIcon, ThemeColor } from '../src/__mocks__/vscode';
import { StockQuote } from '../src/types';

const makeQuote = (overrides: Partial<StockQuote> = {}): StockQuote => ({
  code: 'sh600519',
  name: '贵州茅台',
  currentPrice: 1720.0,
  change: 22.0,
  changePercent: 1.2956,
  updatedAt: 1713100000000,
  ...overrides,
});

describe('StockItem — 有行情数据', () => {
  it('label 为股票名称', () => {
    const item = new StockItem(makeQuote(), 'sh600519', 'redGreen');
    expect(item.label).toBe('贵州茅台');
  });

  it('description 包含当前价和带符号的涨跌幅', () => {
    const item = new StockItem(makeQuote(), 'sh600519', 'redGreen');
    expect(item.description).toContain('1720.00');
    expect(item.description).toContain('+1.30%');
  });

  it('涨时 redGreen 模式设置红色图标', () => {
    const item = new StockItem(makeQuote({ changePercent: 1.5 }), 'sh600519', 'redGreen');
    expect(item.iconPath).toBeInstanceOf(ThemeIcon);
    expect((item.iconPath as ThemeIcon).color).toBeInstanceOf(ThemeColor);
    expect(((item.iconPath as ThemeIcon).color as ThemeColor).id).toBe('charts.red');
  });

  it('跌时 redGreen 模式设置绿色图标', () => {
    const item = new StockItem(makeQuote({ changePercent: -1.5 }), 'sh600519', 'redGreen');
    expect(((item.iconPath as ThemeIcon).color as ThemeColor).id).toBe('charts.green');
  });

  it('平盘时 redGreen 模式设置灰色图标', () => {
    const item = new StockItem(makeQuote({ changePercent: 0 }), 'sh600519', 'redGreen');
    expect(((item.iconPath as ThemeIcon).color as ThemeColor).id).toBe('disabledForeground');
  });

  it('plain 模式不设置 iconPath', () => {
    const item = new StockItem(makeQuote(), 'sh600519', 'plain');
    expect(item.iconPath).toBeUndefined();
  });

  it('跌时 description 前缀为负号', () => {
    const item = new StockItem(makeQuote({ changePercent: -0.5 }), 'sh600519', 'redGreen');
    expect(item.description).toContain('-0.50%');
  });

  it('contextValue 为 stock', () => {
    const item = new StockItem(makeQuote(), 'sh600519', 'redGreen');
    expect(item.contextValue).toBe('stock');
  });
});

describe('StockItem — 无行情数据（null）', () => {
  it('label 显示代码', () => {
    const item = new StockItem(null, 'sh600519', 'redGreen');
    expect(item.label).toBe('sh600519');
  });

  it('description 为 --', () => {
    const item = new StockItem(null, 'sh600519', 'redGreen');
    expect(item.description).toBe('--');
  });

  it('不设置 iconPath', () => {
    const item = new StockItem(null, 'sh600519', 'redGreen');
    expect(item.iconPath).toBeUndefined();
  });
});
