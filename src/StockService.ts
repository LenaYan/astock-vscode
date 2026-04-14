import * as https from 'https';
import { StockQuote } from './types';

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
