import { normalizeCode, parseResponse, parseSuggestResponse } from '../src/StockService';

describe('normalizeCode', () => {
  it('infers Shanghai market for 6-digit codes starting with 6', () => {
    expect(normalizeCode('600519')).toBe('sh600519');
  });

  it('infers Shenzhen market for 6-digit codes starting with 0', () => {
    expect(normalizeCode('000858')).toBe('sz000858');
  });

  it('infers Shenzhen market for 6-digit codes starting with 3', () => {
    expect(normalizeCode('300750')).toBe('sz300750');
  });

  it('infers Beijing market for 6-digit codes starting with 4', () => {
    expect(normalizeCode('430047')).toBe('bj430047');
  });

  it('infers Beijing market for 6-digit codes starting with 8', () => {
    expect(normalizeCode('838202')).toBe('bj838202');
  });

  it('normalizes uppercase sh prefix to lowercase', () => {
    expect(normalizeCode('SH600519')).toBe('sh600519');
  });

  it('returns a lowercase sz-prefixed code as-is', () => {
    expect(normalizeCode('sz000858')).toBe('sz000858');
  });

  it('normalizes uppercase bj prefix to lowercase', () => {
    expect(normalizeCode('BJ838202')).toBe('bj838202');
  });

  it('returns null when the code is shorter than 6 digits', () => {
    expect(normalizeCode('12345')).toBeNull();
  });

  it('returns null when the code is longer than 6 digits', () => {
    expect(normalizeCode('1234567')).toBeNull();
  });

  it('returns null for invalid alphabetic input', () => {
    expect(normalizeCode('INVALID')).toBeNull();
  });

  it('ignores leading and trailing whitespace', () => {
    expect(normalizeCode('  600519  ')).toBe('sh600519');
  });
});

describe('parseResponse', () => {
  const SAMPLE =
    'var hq_str_sh600519="Kweichow Moutai,1700.00,1698.00,1720.00,1725.00,1695.00,1720.00,1721.00,12345,234567890.00";\n' +
    'var hq_str_sz000858="Wuliangye,168.00,166.00,170.00,172.00,165.00,170.00,171.00,8000,136000000.00";\n';

  it('parses two stocks', () => {
    const result = parseResponse(SAMPLE);
    expect(result.size).toBe(2);
  });

  it('parses the stock name and current price', () => {
    const result = parseResponse(SAMPLE);
    const moutai = result.get('sh600519')!;
    expect(moutai.name).toBe('Kweichow Moutai');
    expect(moutai.currentPrice).toBe(1720.00);
  });

  it('calculates price change and percent change', () => {
    const result = parseResponse(SAMPLE);
    const moutai = result.get('sh600519')!;
    // change = 1720 - 1698 = 22, percent = 22/1698*100 ≈ 1.2956
    expect(moutai.change).toBeCloseTo(22.00);
    expect(moutai.changePercent).toBeCloseTo(1.2956, 3);
  });

  it('skips stocks with empty data fields', () => {
    const empty = 'var hq_str_sh600000="";\n';
    const result = parseResponse(empty);
    expect(result.size).toBe(0);
  });

  it('skips lines with fewer than 10 fields', () => {
    const bad = 'var hq_str_sh600000="Name,1.0,2.0";\n';
    const result = parseResponse(bad);
    expect(result.size).toBe(0);
  });

  it('sets the updatedAt timestamp', () => {
    const before = Date.now();
    const result = parseResponse(SAMPLE);
    const after = Date.now();
    const moutai = result.get('sh600519')!;
    expect(moutai.updatedAt).toBeGreaterThanOrEqual(before);
    expect(moutai.updatedAt).toBeLessThanOrEqual(after);
  });
});

describe('parseSuggestResponse', () => {
  it('parses suggestions with code, name, and pinyin', () => {
    const sample =
      'var suggestvalue="贵州茅台,11,600519,sh600519,guizhoumaotai,,贵州茅台,99,1,ESG,,,;永茂泰,11,605208,sh605208,yongmaotai,,永茂泰,99,1,,,";';
    const result = parseSuggestResponse(sample);

    expect(result).toEqual([
      {
        code: 'sh600519',
        name: '贵州茅台',
        pinyin: 'guizhoumaotai',
      },
      {
        code: 'sh605208',
        name: '永茂泰',
        pinyin: 'yongmaotai',
      },
    ]);
  });

  it('returns empty array for empty suggestion payload', () => {
    expect(parseSuggestResponse('var suggestvalue="";')).toEqual([]);
  });

  it('skips invalid or duplicate codes', () => {
    const sample =
      'var suggestvalue="MockA,11,000001,sh600519,mocka,,MockA,99,1,,,;MockB,11,000002,badcode,mockb,,MockB,99,1,,,;MockC,11,000003,sh600519,mockc,,MockC,99,1,,,";';
    const result = parseSuggestResponse(sample);

    expect(result).toEqual([
      {
        code: 'sh600519',
        name: 'MockA',
        pinyin: 'mocka',
      },
    ]);
  });
});
