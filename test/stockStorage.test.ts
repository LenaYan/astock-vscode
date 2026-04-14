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
  it('getWatchlist 为空时返回默认预设股票', () => {
    const ctx = makeContext();
    const storage = new StockStorage(ctx);
    const list = storage.getWatchlist();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]).toMatch(/^(sh|sz|bj)\d{6}$/);
  });

  it('getWatchlist 返回已保存的列表', () => {
    const ctx = makeContext(['sh600519', 'sz000858']);
    const storage = new StockStorage(ctx);
    expect(storage.getWatchlist()).toEqual(['sh600519', 'sz000858']);
  });

  it('add 将新股票追加到末尾', async () => {
    const ctx = makeContext(['sh600519']);
    const storage = new StockStorage(ctx);
    await storage.add('sz000858');
    expect(ctx.globalState.update).toHaveBeenCalledWith(
      'astock.watchlist',
      ['sh600519', 'sz000858']
    );
  });

  it('add 不重复添加已存在的股票', async () => {
    const ctx = makeContext(['sh600519']);
    const storage = new StockStorage(ctx);
    await storage.add('sh600519');
    expect(ctx.globalState.update).not.toHaveBeenCalled();
  });

  it('remove 删除指定股票', async () => {
    const ctx = makeContext(['sh600519', 'sz000858']);
    const storage = new StockStorage(ctx);
    await storage.remove('sh600519');
    expect(ctx.globalState.update).toHaveBeenCalledWith(
      'astock.watchlist',
      ['sz000858']
    );
  });

  it('reorder 更新完整顺序', async () => {
    const ctx = makeContext(['sh600519', 'sz000858', 'sz300750']);
    const storage = new StockStorage(ctx);
    await storage.reorder(['sz300750', 'sh600519', 'sz000858']);
    expect(ctx.globalState.update).toHaveBeenCalledWith(
      'astock.watchlist',
      ['sz300750', 'sh600519', 'sz000858']
    );
  });

  it('has 已存在返回 true', () => {
    const ctx = makeContext(['sh600519']);
    const storage = new StockStorage(ctx);
    expect(storage.has('sh600519')).toBe(true);
  });

  it('has 不存在返回 false', () => {
    const ctx = makeContext(['sh600519']);
    const storage = new StockStorage(ctx);
    expect(storage.has('sz000858')).toBe(false);
  });
});
