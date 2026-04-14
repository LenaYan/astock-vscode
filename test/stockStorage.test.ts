import { StockStorage } from '../src/StockStorage';

function makeContext(initial: string[] = []) {
  const store = new Map<string, unknown>([
    ['astock.watchlist', initial.length > 0 ? initial : undefined],
  ]);
  return {
    globalState: {
      get: jest.fn((key: string, defaultValue?: unknown) =>
        store.has(key) && store.get(key) !== undefined
          ? store.get(key)
          : defaultValue
      ),
      update: jest.fn(async (key: string, value: unknown) => {
        store.set(key, value);
      }),
    },
  } as any;
}

describe('StockStorage', () => {
  it('returns the default preset watchlist when storage is empty', () => {
    const ctx = makeContext();
    const storage = new StockStorage(ctx);
    const list = storage.getWatchlist();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]).toMatch(/^(sh|sz|bj)\d{6}$/);
  });

  it('returns the saved watchlist', () => {
    const ctx = makeContext(['sh600519', 'sz000858']);
    const storage = new StockStorage(ctx);
    expect(storage.getWatchlist()).toEqual(['sh600519', 'sz000858']);
  });

  it('appends a new stock to the end of the list', async () => {
    const ctx = makeContext(['sh600519']);
    const storage = new StockStorage(ctx);
    await storage.add('sz000858');
    expect(ctx.globalState.update).toHaveBeenCalledWith(
      'astock.watchlist',
      ['sh600519', 'sz000858']
    );
  });

  it('does not add a duplicate stock', async () => {
    const ctx = makeContext(['sh600519']);
    const storage = new StockStorage(ctx);
    await storage.add('sh600519');
    expect(ctx.globalState.update).not.toHaveBeenCalled();
  });

  it('removes the specified stock', async () => {
    const ctx = makeContext(['sh600519', 'sz000858']);
    const storage = new StockStorage(ctx);
    await storage.remove('sh600519');
    expect(ctx.globalState.update).toHaveBeenCalledWith(
      'astock.watchlist',
      ['sz000858']
    );
  });

  it('replaces the full watchlist order', async () => {
    const ctx = makeContext(['sh600519', 'sz000858', 'sz300750']);
    const storage = new StockStorage(ctx);
    await storage.reorder(['sz300750', 'sh600519', 'sz000858']);
    expect(ctx.globalState.update).toHaveBeenCalledWith(
      'astock.watchlist',
      ['sz300750', 'sh600519', 'sz000858']
    );
  });

  it('returns true when a stock exists', () => {
    const ctx = makeContext(['sh600519']);
    const storage = new StockStorage(ctx);
    expect(storage.has('sh600519')).toBe(true);
  });

  it('returns false when a stock does not exist', () => {
    const ctx = makeContext(['sh600519']);
    const storage = new StockStorage(ctx);
    expect(storage.has('sz000858')).toBe(false);
  });
});
