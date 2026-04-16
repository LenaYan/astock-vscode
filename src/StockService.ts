import * as https from 'https';
import { StockQuote, StockSuggestion } from './types';

/**
 * Normalize user input into a lowercase stock code with market prefix.
 * Example: '600519' -> 'sh600519', 'SZ000858' -> 'sz000858'
 * Returns null when the input cannot be recognized.
 */
export function normalizeCode(input: string): string | null {
  const trimmed = input.trim().toLowerCase();
  if (/^(sh|sz|bj)\d{6}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d{6}$/.test(trimmed)) {
    const first = trimmed[0];
    if (first === '6') return `sh${trimmed}`;
    if (first === '0' || first === '3') return `sz${trimmed}`;
    if (first === '4' || first === '8') return `bj${trimmed}`;
  }
  return null;
}

/**
 * Parse the GBK text response returned by the Sina Finance API.
 * Each line is formatted as: var hq_str_sh600519="field0,field1,...";
 * Field indexes: 0=name, 2=previous close, 3=current price
 */
export function parseResponse(body: string): Map<string, StockQuote> {
  const result = new Map<string, StockQuote>();
  const lineRegex = /var hq_str_(\w+)="([^"]*)";/g;
  let match: RegExpExecArray | null;
  while ((match = lineRegex.exec(body)) !== null) {
    const code = match[1];
    const data = match[2];
    if (!data.trim()) continue;
    const fields = data.split(',');
    if (fields.length < 10) continue;
    const closePrice = parseFloat(fields[2]) || 0;
    const currentPrice = parseFloat(fields[3]) || 0;
    const change = currentPrice - closePrice;
    const changePercent = closePrice > 0 ? (change / closePrice) * 100 : 0;
    result.set(code, {
      code,
      name: fields[0],
      currentPrice,
      change,
      changePercent,
      updatedAt: Date.now(),
    });
  }
  return result;
}

/**
 * Parse the GBK suggest response from Sina Finance.
 * Response format:
 *   var suggestvalue="name,market,numCode,fullCode,pinyin,...;...";
 */
export function parseSuggestResponse(body: string): StockSuggestion[] {
  const match = body.match(/var\s+suggest\w*="([^"]*)";/);
  if (!match || !match[1].trim()) return [];

  const suggestions: StockSuggestion[] = [];
  const seen = new Set<string>();

  for (const row of match[1].split(';')) {
    if (!row.trim()) continue;
    const fields = row.split(',');
    if (fields.length < 4) continue;

    const name = fields[0]?.trim() ?? '';
    const code = fields[3]?.trim().toLowerCase() ?? '';
    const pinyin = fields[4]?.trim().toLowerCase() ?? '';

    if (!name || !/^(sh|sz|bj)\d{6}$/.test(code)) continue;
    if (seen.has(code)) continue;

    seen.add(code);
    suggestions.push({ code, name, pinyin });
  }

  return suggestions;
}

/**
 * Fetch stock quotes in batch from the Sina Finance API.
 * Returns an empty Map on failure so callers can keep cached data.
 */
export function fetchQuotes(codes: string[]): Promise<Map<string, StockQuote>> {
  return new Promise((resolve) => {
    if (codes.length === 0) {
      resolve(new Map());
      return;
    }
    const url = `https://hq.sinajs.cn/list=${codes.join(',')}`;
    const req = https.get(
      url,
      {
        headers: {
          Referer: 'https://finance.sina.com.cn',
          'User-Agent': 'Mozilla/5.0',
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('error', () => resolve(new Map()));
        res.on('end', () => {
          try {
            const buffer = Buffer.concat(chunks);
            const body = new TextDecoder('gbk').decode(buffer);
            resolve(parseResponse(body));
          } catch {
            resolve(new Map());
          }
        });
      }
    );
    req.on('error', () => resolve(new Map()));
    req.end();
  });
}

/**
 * Search stock suggestions by Chinese name or pinyin keyword.
 */
export function fetchSuggestions(keyword: string): Promise<StockSuggestion[]> {
  return new Promise((resolve) => {
    const key = keyword.trim();
    if (!key) {
      resolve([]);
      return;
    }

    const url = `https://suggest3.sinajs.cn/suggest/type=11,12,13,14,15&key=${encodeURIComponent(key)}`;
    const req = https.get(
      url,
      {
        headers: {
          Referer: 'https://finance.sina.com.cn',
          'User-Agent': 'Mozilla/5.0',
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('error', () => resolve([]));
        res.on('end', () => {
          try {
            const buffer = Buffer.concat(chunks);
            const body = new TextDecoder('gbk').decode(buffer);
            resolve(parseSuggestResponse(body));
          } catch {
            resolve([]);
          }
        });
      }
    );

    req.on('error', () => resolve([]));
    req.end();
  });
}
