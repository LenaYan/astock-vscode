import { normalizeCode, parseResponse } from '../src/StockService';

describe('normalizeCode', () => {
  it('6开头6位数字推断为沪市', () => {
    expect(normalizeCode('600519')).toBe('sh600519');
  });

  it('0开头6位数字推断为深市', () => {
    expect(normalizeCode('000858')).toBe('sz000858');
  });

  it('3开头6位数字推断为深市', () => {
    expect(normalizeCode('300750')).toBe('sz300750');
  });

  it('4开头6位数字推断为北交所', () => {
    expect(normalizeCode('430047')).toBe('bj430047');
  });

  it('8开头6位数字推断为北交所', () => {
    expect(normalizeCode('838202')).toBe('bj838202');
  });

  it('带sh前缀大写转小写', () => {
    expect(normalizeCode('SH600519')).toBe('sh600519');
  });

  it('带sz前缀直接返回', () => {
    expect(normalizeCode('sz000858')).toBe('sz000858');
  });

  it('带bj前缀大写转小写', () => {
    expect(normalizeCode('BJ838202')).toBe('bj838202');
  });

  it('位数不足6位返回null', () => {
    expect(normalizeCode('12345')).toBeNull();
  });

  it('位数超过6位返回null', () => {
    expect(normalizeCode('1234567')).toBeNull();
  });

  it('非数字字母返回null', () => {
    expect(normalizeCode('INVALID')).toBeNull();
  });

  it('忽略首尾空格', () => {
    expect(normalizeCode('  600519  ')).toBe('sh600519');
  });
});

describe('parseResponse', () => {
  const SAMPLE =
    'var hq_str_sh600519="贵州茅台,1700.00,1698.00,1720.00,1725.00,1695.00,1720.00,1721.00,12345,234567890.00";\n' +
    'var hq_str_sz000858="五粮液,168.00,166.00,170.00,172.00,165.00,170.00,171.00,8000,136000000.00";\n';

  it('解析出两只股票', () => {
    const result = parseResponse(SAMPLE);
    expect(result.size).toBe(2);
  });

  it('解析股票名称和当前价', () => {
    const result = parseResponse(SAMPLE);
    const moutai = result.get('sh600519')!;
    expect(moutai.name).toBe('贵州茅台');
    expect(moutai.currentPrice).toBe(1720.00);
  });

  it('计算涨跌幅', () => {
    const result = parseResponse(SAMPLE);
    const moutai = result.get('sh600519')!;
    // change = 1720 - 1698 = 22, percent = 22/1698*100 ≈ 1.2956
    expect(moutai.change).toBeCloseTo(22.00);
    expect(moutai.changePercent).toBeCloseTo(1.2956, 3);
  });

  it('空数据字段的股票被跳过', () => {
    const empty = 'var hq_str_sh600000="";\n';
    const result = parseResponse(empty);
    expect(result.size).toBe(0);
  });

  it('字段不足10个的行被跳过', () => {
    const bad = 'var hq_str_sh600000="名称,1.0,2.0";\n';
    const result = parseResponse(bad);
    expect(result.size).toBe(0);
  });

  it('设置了updatedAt时间戳', () => {
    const before = Date.now();
    const result = parseResponse(SAMPLE);
    const after = Date.now();
    const moutai = result.get('sh600519')!;
    expect(moutai.updatedAt).toBeGreaterThanOrEqual(before);
    expect(moutai.updatedAt).toBeLessThanOrEqual(after);
  });
});
