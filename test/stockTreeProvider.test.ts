import { StockTreeProvider } from '../src/StockTreeProvider';
import { StockStorage } from '../src/StockStorage';
import { StockItem } from '../src/StockItem';
import { DataTransfer, DataTransferItem } from '../src/__mocks__/vscode';

jest.mock('../src/StockService', () => ({
  fetchQuotes: jest.fn().mockResolvedValue(new Map([
    ['sh600519', {
      code: 'sh600519', name: '贵州茅台', currentPrice: 1720.0,
      change: 22.0, changePercent: 1.2956, updatedAt: Date.now(),
    }],
  ])),
}));

import { fetchQuotes } from '../src/StockService';

function makeStorage(codes: string[] = ['sh600519', 'sz000858']) {
  const store = new Map<string, unknown>([['astock.watchlist', codes]]);
  return {
    getWatchlist: jest.fn(() => store.get('astock.watchlist') as string[]),
    reorder: jest.fn(async (newList: string[]) => { store.set('astock.watchlist', newList); }),
    add: jest.fn(),
    remove: jest.fn(),
    has: jest.fn(),
  } as unknown as StockStorage;
}

describe('StockTreeProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('getChildren 返回每个 watchlist 代码对应的 StockItem', () => {
    const storage = makeStorage(['sh600519', 'sz000858']);
    const provider = new StockTreeProvider(storage);
    const items = provider.getChildren();
    expect(items).toHaveLength(2);
    expect(items[0]).toBeInstanceOf(StockItem);
    expect(items[0].code).toBe('sh600519');
    expect(items[1].code).toBe('sz000858');
  });

  it('getChildren 在 cache 有数据时传入 quote', async () => {
    const storage = makeStorage(['sh600519']);
    const provider = new StockTreeProvider(storage);
    await provider.refresh();
    const items = provider.getChildren();
    expect(items[0].quote).not.toBeNull();
    expect(items[0].quote?.name).toBe('贵州茅台');
  });

  it('getChildren 在 cache 无数据时 quote 为 null', () => {
    const storage = makeStorage(['sz999999']);
    const provider = new StockTreeProvider(storage);
    const items = provider.getChildren();
    expect(items[0].quote).toBeNull();
  });

  it('refresh 调用 fetchQuotes 并填充 cache', async () => {
    const storage = makeStorage(['sh600519']);
    const provider = new StockTreeProvider(storage);
    await provider.refresh();
    expect(fetchQuotes).toHaveBeenCalledWith(['sh600519']);
    const items = provider.getChildren();
    expect(items[0].quote?.currentPrice).toBe(1720.0);
  });

  it('refresh 在 watchlist 为空时不调用 fetchQuotes', async () => {
    const storage = makeStorage([]);
    const provider = new StockTreeProvider(storage);
    await provider.refresh();
    expect(fetchQuotes).not.toHaveBeenCalled();
  });

  it('refresh 触发 onDidChangeTreeData 事件', async () => {
    const storage = makeStorage(['sh600519']);
    const provider = new StockTreeProvider(storage);
    const listener = jest.fn();
    provider.onDidChangeTreeData(listener);
    await provider.refresh();
    expect(listener).toHaveBeenCalled();
  });

  it('startAutoRefresh 立即调用 refresh', async () => {
    jest.useFakeTimers();
    const storage = makeStorage(['sh600519']);
    const provider = new StockTreeProvider(storage);
    provider.startAutoRefresh();
    await Promise.resolve(); // flush microtasks
    expect(fetchQuotes).toHaveBeenCalled();
    provider.stopAutoRefresh();
    jest.useRealTimers();
  });

  it('stopAutoRefresh 停止定时器', () => {
    jest.useFakeTimers();
    const storage = makeStorage(['sh600519']);
    const provider = new StockTreeProvider(storage);
    provider.startAutoRefresh();
    provider.stopAutoRefresh();
    jest.clearAllMocks();
    jest.advanceTimersByTime(10000);
    expect(fetchQuotes).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('startAutoRefresh 二次调用不重复创建定时器', () => {
    jest.useFakeTimers();
    const storage = makeStorage(['sh600519']);
    const provider = new StockTreeProvider(storage);
    provider.startAutoRefresh();
    jest.clearAllMocks();
    provider.startAutoRefresh();
    provider.stopAutoRefresh();
    jest.advanceTimersByTime(10000);
    expect(fetchQuotes).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('handleDrag 将代码数组写入 DataTransfer', () => {
    const storage = makeStorage();
    const provider = new StockTreeProvider(storage);
    const dt = new DataTransfer();
    const item = { code: 'sh600519' } as StockItem;
    provider.handleDrag([item], dt as unknown as import('vscode').DataTransfer);
    const transferred = dt.get('application/vnd.astock.code');
    expect(transferred).toBeInstanceOf(DataTransferItem);
    expect((transferred as DataTransferItem).value).toEqual(['sh600519']);
  });

  it('handleDrop 将拖拽项插入目标位置之前', async () => {
    const storage = makeStorage(['sh600519', 'sz000858', 'sz300750']);
    const provider = new StockTreeProvider(storage);
    const dt = new DataTransfer();
    dt.set('application/vnd.astock.code', new DataTransferItem(['sz300750']));
    const target = { code: 'sh600519' } as StockItem;
    await provider.handleDrop(target, dt as unknown as import('vscode').DataTransfer);
    expect(storage.reorder).toHaveBeenCalledWith(['sz300750', 'sh600519', 'sz000858']);
  });

  it('handleDrop target 为 undefined 时追加到末尾', async () => {
    const storage = makeStorage(['sh600519', 'sz000858']);
    const provider = new StockTreeProvider(storage);
    const dt = new DataTransfer();
    dt.set('application/vnd.astock.code', new DataTransferItem(['sz000858']));
    await provider.handleDrop(undefined, dt as unknown as import('vscode').DataTransfer);
    expect(storage.reorder).toHaveBeenCalledWith(['sh600519', 'sz000858']);
  });
});
