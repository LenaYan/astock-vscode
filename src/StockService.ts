import * as https from 'https';
import { StockQuote } from './types';

/**
 * 将用户输入的股票代码标准化为带市场前缀的小写代码。
 * 例：'600519' → 'sh600519', 'SZ000858' → 'sz000858'
 * 无法识别时返回 null。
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
 * 解析新浪财经 API 的 GBK 文本响应。
 * 每行格式：var hq_str_sh600519="字段0,字段1,...";
 * 字段索引：0=名称, 2=昨收, 3=当前价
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
 * 从新浪财经 API 批量拉取股票行情。
 * 失败时静默返回空 Map（调用方保留上次缓存数据）。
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
