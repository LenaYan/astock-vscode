import { StockTreeProvider } from '../src/StockTreeProvider';
import { StockStorage } from '../src/StockStorage';
import { StockItem } from '../src/StockItem';
import { DataTransfer, DataTransferItem } from '../src/__mocks__/vscode';

jest.mock('../src/StockService', () => ({
  fetchQuotes: jest.fn().mockResolvedValue(new Map([
    ['sh600519', {
      code: 'sh600519', name: 'Kweichow Moutai', currentPrice: 1720.0,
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

  it('returns a StockItem for each code in the watchlist', () => {
    const storage = makeStorage(['sh600519', 'sz000858']);
    const provider = new StockTreeProvider(storage);
    const items = provider.getChildren();
    expect(items).toHaveLength(2);
    expect(items[0]).toBeInstanceOf(StockItem);
    expect(items[0].code).toBe('sh600519');
    expect(items[1].code).toBe('sz000858');
  });

  it('passes quote data when the cache contains an entry', async () => {
    const storage = makeStorage(['sh600519']);
    const provider = new StockTreeProvider(storage);
    await provider.refresh();
    const items = provider.getChildren();
    expect(items[0].quote).not.toBeNull();
    expect(items[0].quote?.name).toBe('Kweichow Moutai');
  });

  it('uses a null quote when the cache has no data', () => {
    const storage = makeStorage(['sz999999']);
    const provider = new StockTreeProvider(storage);
    const items = provider.getChildren();
    expect(items[0].quote).toBeNull();
  });

  it('calls fetchQuotes and fills the cache on refresh', async () => {
    const storage = makeStorage(['sh600519']);
    const provider = new StockTreeProvider(storage);
    await provider.refresh();
    expect(fetchQuotes).toHaveBeenCalledWith(['sh600519']);
    const items = provider.getChildren();
    expect(items[0].quote?.currentPrice).toBe(1720.0);
  });

  it('does not call fetchQuotes when the watchlist is empty', async () => {
    const storage = makeStorage([]);
    const provider = new StockTreeProvider(storage);
    await provider.refresh();
    expect(fetchQuotes).not.toHaveBeenCalled();
  });

  it('fires onDidChangeTreeData during refresh', async () => {
    const storage = makeStorage(['sh600519']);
    const provider = new StockTreeProvider(storage);
    const listener = jest.fn();
    provider.onDidChangeTreeData(listener);
    await provider.refresh();
    expect(listener).toHaveBeenCalled();
  });

  it('calls refresh immediately when auto refresh starts', async () => {
    jest.useFakeTimers();
    const storage = makeStorage(['sh600519']);
    const provider = new StockTreeProvider(storage);
    provider.startAutoRefresh();
    await Promise.resolve(); // flush microtasks
    expect(fetchQuotes).toHaveBeenCalled();
    provider.stopAutoRefresh();
    jest.useRealTimers();
  });

  it('stops the timer in stopAutoRefresh', () => {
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

  it('does not create a duplicate timer when startAutoRefresh is called twice', () => {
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

  it('writes dragged codes into the DataTransfer object', () => {
    const storage = makeStorage();
    const provider = new StockTreeProvider(storage);
    const dt = new DataTransfer();
    const item = { code: 'sh600519' } as StockItem;
    provider.handleDrag([item], dt as unknown as import('vscode').DataTransfer);
    const transferred = dt.get('application/vnd.astock.code');
    expect(transferred).toBeInstanceOf(DataTransferItem);
    expect((transferred as DataTransferItem).value).toEqual(['sh600519']);
  });

  it('inserts dragged items before the target position on drop', async () => {
    const storage = makeStorage(['sh600519', 'sz000858', 'sz300750']);
    const provider = new StockTreeProvider(storage);
    const dt = new DataTransfer();
    dt.set('application/vnd.astock.code', new DataTransferItem(['sz300750']));
    const target = { code: 'sh600519' } as StockItem;
    await provider.handleDrop(target, dt as unknown as import('vscode').DataTransfer);
    expect(storage.reorder).toHaveBeenCalledWith(['sz300750', 'sh600519', 'sz000858']);
  });

  it('appends dragged items when the drop target is undefined', async () => {
    const storage = makeStorage(['sh600519', 'sz000858']);
    const provider = new StockTreeProvider(storage);
    const dt = new DataTransfer();
    dt.set('application/vnd.astock.code', new DataTransferItem(['sz000858']));
    await provider.handleDrop(undefined, dt as unknown as import('vscode').DataTransfer);
    expect(storage.reorder).toHaveBeenCalledWith(['sh600519', 'sz000858']);
  });
});
