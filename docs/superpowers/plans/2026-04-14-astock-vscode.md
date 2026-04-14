# A股行情助手 VS Code 插件 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 创建一个 VS Code 插件，在侧边栏 TreeView 中实时展示 A 股行情，支持添加、删除、拖拽排序自选股，每 5 秒自动刷新，数据来源新浪财经 API。

**Architecture:** 6 个 TypeScript 模块职责分离：StockService 负责 HTTP 请求和解析，StockStorage 持久化自选股列表，StockItem 渲染 TreeItem，StockTreeProvider 整合列表逻辑与拖拽排序，extension.ts 注册命令与生命周期。纯原生 VS Code API，无第三方运行时依赖。

**Tech Stack:** TypeScript 5, VS Code Extension API (^1.85.0), Node.js 内置 `https` + `TextDecoder('gbk')`, Jest + ts-jest (测试), `@types/vscode`

---

## 文件清单

| 状态 | 路径 | 职责 |
|------|------|------|
| 新建 | `package.json` | 插件 manifest：contributes、命令、视图、配置 |
| 新建 | `tsconfig.json` | TypeScript 编译配置 |
| 新建 | `jest.config.js` | Jest + ts-jest 配置，映射 vscode mock |
| 新建 | `.gitignore` | 忽略 node_modules、out |
| 新建 | `src/__mocks__/vscode.ts` | VS Code API 的 Jest mock |
| 新建 | `src/types.ts` | `StockQuote` 接口 |
| 新建 | `src/StockService.ts` | `normalizeCode`, `parseResponse`, `fetchQuotes` |
| 新建 | `src/StockStorage.ts` | `globalState` 持久化，增删排序 |
| 新建 | `src/StockItem.ts` | `vscode.TreeItem` 子类，渲染单行 |
| 新建 | `src/StockTreeProvider.ts` | `TreeDataProvider` + `DragAndDropController` + 定时器 |
| 新建 | `src/extension.ts` | `activate` / `deactivate` |
| 新建 | `test/stockService.test.ts` | StockService 单元测试 |
| 新建 | `test/stockStorage.test.ts` | StockStorage 单元测试 |
| 新建 | `test/stockItem.test.ts` | StockItem 单元测试 |

---

## Task 1: 项目脚手架

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `jest.config.js`
- Create: `.gitignore`
- Create: `src/__mocks__/vscode.ts`

- [ ] **Step 1: 创建 package.json**

```json
{
  "name": "astock-vscode",
  "displayName": "A股行情助手",
  "description": "在 VS Code 侧边栏实时查看 A 股市场个股行情",
  "version": "1.0.0",
  "publisher": "astock",
  "engines": { "vscode": "^1.85.0" },
  "categories": ["Other"],
  "activationEvents": [],
  "main": "./out/extension.js",
  "contributes": {
    "views": {
      "explorer": [
        {
          "id": "astockWatcher",
          "name": "A股行情",
          "icon": "$(graph)"
        }
      ]
    },
    "commands": [
      {
        "command": "astock.addStock",
        "title": "添加股票",
        "icon": "$(add)"
      },
      {
        "command": "astock.removeStock",
        "title": "删除股票",
        "icon": "$(trash)"
      },
      {
        "command": "astock.refresh",
        "title": "刷新行情",
        "icon": "$(refresh)"
      }
    ],
    "menus": {
      "view/title": [
        {
          "command": "astock.addStock",
          "when": "view == astockWatcher",
          "group": "navigation"
        },
        {
          "command": "astock.refresh",
          "when": "view == astockWatcher",
          "group": "navigation"
        }
      ],
      "view/item/context": [
        {
          "command": "astock.removeStock",
          "when": "view == astockWatcher && viewItem == stock",
          "group": "inline"
        }
      ]
    },
    "configuration": {
      "title": "A股行情助手",
      "properties": {
        "astock.colorTheme": {
          "type": "string",
          "enum": ["redGreen", "plain"],
          "enumDescriptions": ["红涨绿跌（涨红跌绿）", "默认文字颜色（不区分涨跌）"],
          "default": "redGreen",
          "description": "涨跌颜色主题"
        }
      }
    }
  },
  "scripts": {
    "compile": "tsc -p ./",
    "test": "jest"
  },
  "devDependencies": {
    "@types/vscode": "^1.85.0",
    "@types/jest": "^29.5.0",
    "@types/node": "^20.0.0",
    "jest": "^29.5.0",
    "ts-jest": "^29.1.0",
    "typescript": "^5.3.0"
  }
}
```

- [ ] **Step 2: 创建 tsconfig.json**

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "ES2020",
    "lib": ["ES2020"],
    "outDir": "out",
    "rootDir": "src",
    "sourceMap": true,
    "strict": true,
    "esModuleInterop": true
  },
  "include": ["src"],
  "exclude": ["src/__mocks__", "node_modules", "out"]
}
```

- [ ] **Step 3: 创建 jest.config.js**

```javascript
/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^vscode$': '<rootDir>/src/__mocks__/vscode.ts'
  },
  testMatch: ['<rootDir>/test/**/*.test.ts'],
  globals: {
    'ts-jest': {
      tsconfig: {
        module: 'commonjs',
        strict: true,
        esModuleInterop: true,
        target: 'ES2020'
      }
    }
  }
};
```

- [ ] **Step 4: 创建 .gitignore**

```
node_modules/
out/
*.vsix
.vscode-test/
```

- [ ] **Step 5: 创建 src/__mocks__/vscode.ts**

```typescript
export class ThemeIcon {
  constructor(public id: string, public color?: ThemeColor) {}
}

export class ThemeColor {
  constructor(public id: string) {}
}

export enum TreeItemCollapsibleState {
  None = 0,
  Collapsed = 1,
  Expanded = 2,
}

export class TreeItem {
  description?: string;
  iconPath?: ThemeIcon;
  tooltip?: string;
  contextValue?: string;
  constructor(
    public label: string,
    public collapsibleState?: TreeItemCollapsibleState
  ) {}
}

export class EventEmitter<T> {
  private _listeners: Array<(e: T) => void> = [];
  event = (listener: (e: T) => void) => {
    this._listeners.push(listener);
    return { dispose: () => {} };
  };
  fire(data: T): void {
    this._listeners.forEach((l) => l(data));
  }
}

export class DataTransferItem {
  constructor(public value: unknown) {}
}

export class DataTransfer {
  private _map = new Map<string, DataTransferItem>();
  set(type: string, item: DataTransferItem): void {
    this._map.set(type, item);
  }
  get(type: string): DataTransferItem | undefined {
    return this._map.get(type);
  }
}

export const workspace = {
  getConfiguration: jest.fn().mockReturnValue({
    get: jest.fn().mockReturnValue('redGreen'),
  }),
  onDidChangeConfiguration: jest.fn().mockReturnValue({ dispose: jest.fn() }),
};

export const window = {
  showInputBox: jest.fn(),
  showWarningMessage: jest.fn(),
  showErrorMessage: jest.fn(),
};
```

- [ ] **Step 6: 安装依赖**

```bash
cd /Users/ryan1/Claude/plugins/astock-vscode
npm install
```

Expected: `node_modules/` 创建成功，无 peer dependency 错误。

- [ ] **Step 7: 验证 jest 能识别配置**

```bash
npx jest --listTests
```

Expected: 输出为空（还没有测试文件），不报错。

- [ ] **Step 8: Commit**

```bash
git add package.json tsconfig.json jest.config.js .gitignore src/__mocks__/vscode.ts package-lock.json
git commit -m "feat: project scaffold, jest config, vscode mock"
```

---

## Task 2: types.ts

**Files:**
- Create: `src/types.ts`

- [ ] **Step 1: 创建 src/types.ts**

```typescript
export interface StockQuote {
  code: string;          // 完整代码，如 "sh600519"
  name: string;          // 股票名称，如 "贵州茅台"
  currentPrice: number;
  change: number;        // 涨跌额
  changePercent: number; // 涨跌幅，如 2.35 表示 +2.35%
  updatedAt: number;     // Date.now()
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types.ts
git commit -m "feat: add StockQuote type"
```

---

## Task 3: StockService — 解析逻辑（TDD）

**Files:**
- Create: `test/stockService.test.ts`
- Create: `src/StockService.ts`

- [ ] **Step 1: 创建失败测试 test/stockService.test.ts**

```typescript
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

  it('位数不足5位返回null', () => {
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
```

- [ ] **Step 2: 运行测试，确认失败**

```bash
cd /Users/ryan1/Claude/plugins/astock-vscode
npx jest test/stockService.test.ts
```

Expected: FAIL — `Cannot find module '../src/StockService'`

- [ ] **Step 3: 创建 src/StockService.ts**

```typescript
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
```

- [ ] **Step 4: 运行测试，确认通过**

```bash
npx jest test/stockService.test.ts
```

Expected: PASS — 所有 12 个测试通过。

- [ ] **Step 5: Commit**

```bash
git add src/StockService.ts test/stockService.test.ts
git commit -m "feat: StockService — normalizeCode, parseResponse, fetchQuotes"
```

---

## Task 4: StockStorage（TDD）

**Files:**
- Create: `test/stockStorage.test.ts`
- Create: `src/StockStorage.ts`

- [ ] **Step 1: 创建失败测试 test/stockStorage.test.ts**

```typescript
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
```

- [ ] **Step 2: 运行测试，确认失败**

```bash
npx jest test/stockStorage.test.ts
```

Expected: FAIL — `Cannot find module '../src/StockStorage'`

- [ ] **Step 3: 创建 src/StockStorage.ts**

```typescript
import * as vscode from 'vscode';

const WATCHLIST_KEY = 'astock.watchlist';

const DEFAULT_WATCHLIST = [
  'sh600519', // 贵州茅台
  'sz000858', // 五粮液
  'sz300750', // 宁德时代
];

export class StockStorage {
  constructor(private readonly context: vscode.ExtensionContext) {}

  getWatchlist(): string[] {
    return this.context.globalState.get<string[]>(
      WATCHLIST_KEY,
      DEFAULT_WATCHLIST
    );
  }

  async add(code: string): Promise<void> {
    const list = this.getWatchlist();
    if (list.includes(code)) return;
    await this.context.globalState.update(WATCHLIST_KEY, [...list, code]);
  }

  async remove(code: string): Promise<void> {
    const list = this.getWatchlist().filter((c) => c !== code);
    await this.context.globalState.update(WATCHLIST_KEY, list);
  }

  async reorder(codes: string[]): Promise<void> {
    await this.context.globalState.update(WATCHLIST_KEY, codes);
  }

  has(code: string): boolean {
    return this.getWatchlist().includes(code);
  }
}
```

- [ ] **Step 4: 运行测试，确认通过**

```bash
npx jest test/stockStorage.test.ts
```

Expected: PASS — 所有 8 个测试通过。

- [ ] **Step 5: Commit**

```bash
git add src/StockStorage.ts test/stockStorage.test.ts
git commit -m "feat: StockStorage — add, remove, reorder, has"
```

---

## Task 5: StockItem（TDD）

**Files:**
- Create: `test/stockItem.test.ts`
- Create: `src/StockItem.ts`

- [ ] **Step 1: 创建失败测试 test/stockItem.test.ts**

```typescript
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
```

- [ ] **Step 2: 运行测试，确认失败**

```bash
npx jest test/stockItem.test.ts
```

Expected: FAIL — `Cannot find module '../src/StockItem'`

- [ ] **Step 3: 创建 src/StockItem.ts**

```typescript
import * as vscode from 'vscode';
import { StockQuote } from './types';

export class StockItem extends vscode.TreeItem {
  constructor(
    public readonly quote: StockQuote | null,
    public readonly code: string,
    colorTheme: 'redGreen' | 'plain'
  ) {
    super(
      quote?.name ?? code,
      vscode.TreeItemCollapsibleState.None
    );

    this.contextValue = 'stock';

    if (quote) {
      const sign = quote.changePercent >= 0 ? '+' : '';
      this.description = `${quote.currentPrice.toFixed(2)}  ${sign}${quote.changePercent.toFixed(2)}%`;
      this.tooltip = new vscode.MarkdownString(
        `**${quote.name}** (${code})\n\n` +
        `当前价：${quote.currentPrice.toFixed(2)}\n\n` +
        `涨跌幅：${sign}${quote.changePercent.toFixed(2)}%\n\n` +
        `更新：${new Date(quote.updatedAt).toLocaleTimeString()}`
      );

      if (colorTheme === 'redGreen') {
        let colorId: string;
        if (quote.changePercent > 0) {
          colorId = 'charts.red';
        } else if (quote.changePercent < 0) {
          colorId = 'charts.green';
        } else {
          colorId = 'disabledForeground';
        }
        this.iconPath = new vscode.ThemeIcon(
          'circle-filled',
          new vscode.ThemeColor(colorId)
        );
      }
    } else {
      this.description = '--';
      this.tooltip = `${code}\n未获取到数据`;
    }
  }
}
```

**注意：** `vscode.MarkdownString` 在 mock 中未定义，需要在测试中补充 mock，或在 `tooltip` 类型不影响测试断言。`tooltip` 未被上述测试检查，可正常通过。若编译报错，在 `src/__mocks__/vscode.ts` 末尾添加：

```typescript
export class MarkdownString {
  constructor(public value: string) {}
}
```

- [ ] **Step 4: 在 src/__mocks__/vscode.ts 末尾追加 MarkdownString**

打开 `src/__mocks__/vscode.ts`，在文件末尾添加：

```typescript
export class MarkdownString {
  constructor(public value: string) {}
}
```

- [ ] **Step 5: 运行测试，确认通过**

```bash
npx jest test/stockItem.test.ts
```

Expected: PASS — 所有 11 个测试通过。

- [ ] **Step 6: Commit**

```bash
git add src/StockItem.ts src/__mocks__/vscode.ts test/stockItem.test.ts
git commit -m "feat: StockItem TreeItem renderer with color theme support"
```

---

## Task 6: StockTreeProvider

**Files:**
- Create: `src/StockTreeProvider.ts`

- [ ] **Step 1: 创建 src/StockTreeProvider.ts**

```typescript
import * as vscode from 'vscode';
import { StockItem } from './StockItem';
import { StockStorage } from './StockStorage';
import { StockQuote } from './types';
import { fetchQuotes } from './StockService';

const DRAG_MIME = 'application/vnd.astock.code';

export class StockTreeProvider
  implements
    vscode.TreeDataProvider<StockItem>,
    vscode.TreeDragAndDropController<StockItem>
{
  readonly dropMimeTypes = [DRAG_MIME];
  readonly dragMimeTypes = [DRAG_MIME];

  private readonly _onDidChangeTreeData =
    new vscode.EventEmitter<StockItem | undefined | null>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private cache = new Map<string, StockQuote>();
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly storage: StockStorage) {}

  getTreeItem(element: StockItem): vscode.TreeItem {
    return element;
  }

  getChildren(): StockItem[] {
    const theme = vscode.workspace
      .getConfiguration('astock')
      .get<string>('colorTheme', 'redGreen') as 'redGreen' | 'plain';

    return this.storage
      .getWatchlist()
      .map(
        (code) =>
          new StockItem(this.cache.get(code) ?? null, code, theme)
      );
  }

  async refresh(): Promise<void> {
    const codes = this.storage.getWatchlist();
    if (codes.length > 0) {
      const quotes = await fetchQuotes(codes);
      quotes.forEach((quote, code) => this.cache.set(code, quote));
    }
    this._onDidChangeTreeData.fire(undefined);
  }

  startAutoRefresh(): void {
    void this.refresh();
    this.timer = setInterval(() => void this.refresh(), 5000);
  }

  stopAutoRefresh(): void {
    if (this.timer !== undefined) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  handleDrag(
    source: readonly StockItem[],
    dataTransfer: vscode.DataTransfer
  ): void {
    dataTransfer.set(
      DRAG_MIME,
      new vscode.DataTransferItem(source.map((i) => i.code))
    );
  }

  async handleDrop(
    target: StockItem | undefined,
    dataTransfer: vscode.DataTransfer
  ): Promise<void> {
    const transferItem = dataTransfer.get(DRAG_MIME);
    if (!transferItem) return;
    const draggedCodes: string[] = transferItem.value as string[];
    const list = this.storage.getWatchlist();
    const filtered = list.filter((c) => !draggedCodes.includes(c));
    let insertIdx = target ? filtered.indexOf(target.code) : filtered.length;
    if (insertIdx < 0) insertIdx = filtered.length;
    const newList = [
      ...filtered.slice(0, insertIdx),
      ...draggedCodes,
      ...filtered.slice(insertIdx),
    ];
    await this.storage.reorder(newList);
    this._onDidChangeTreeData.fire(undefined);
  }
}
```

- [ ] **Step 2: 运行全部测试确认无回归**

```bash
npx jest
```

Expected: PASS — 所有测试通过（StockService + StockStorage + StockItem）。

- [ ] **Step 3: Commit**

```bash
git add src/StockTreeProvider.ts
git commit -m "feat: StockTreeProvider — TreeDataProvider, DnD, auto-refresh"
```

---

## Task 7: extension.ts

**Files:**
- Create: `src/extension.ts`

- [ ] **Step 1: 创建 src/extension.ts**

```typescript
import * as vscode from 'vscode';
import { StockTreeProvider } from './StockTreeProvider';
import { StockStorage } from './StockStorage';
import { normalizeCode } from './StockService';

export function activate(context: vscode.ExtensionContext): void {
  const storage = new StockStorage(context);
  const provider = new StockTreeProvider(storage);

  const treeView = vscode.window.createTreeView('astockWatcher', {
    treeDataProvider: provider,
    dragAndDropController: provider,
    canSelectMany: false,
  });

  provider.startAutoRefresh();

  context.subscriptions.push(treeView);

  context.subscriptions.push(
    vscode.commands.registerCommand('astock.addStock', async () => {
      const input = await vscode.window.showInputBox({
        prompt: '输入股票代码，如 600519 或 sh600519',
        placeHolder: '600519',
      });
      if (!input) return;

      const code = normalizeCode(input);
      if (!code) {
        vscode.window.showErrorMessage(
          '无效的股票代码：请输入 6 位数字代码（如 600519）或带市场前缀的代码（如 sh600519、sz000858）'
        );
        return;
      }

      if (storage.has(code)) {
        vscode.window.showWarningMessage(`${code} 已在自选列表中`);
        return;
      }

      await storage.add(code);
      void provider.refresh();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'astock.removeStock',
      async (item: { code: string }) => {
        await storage.remove(item.code);
        void provider.refresh();
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('astock.refresh', () => {
      void provider.refresh();
    })
  );

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('astock.colorTheme')) {
        void provider.refresh();
      }
    })
  );

  context.subscriptions.push({
    dispose: () => provider.stopAutoRefresh(),
  });
}

export function deactivate(): void {}
```

- [ ] **Step 2: Commit**

```bash
git add src/extension.ts
git commit -m "feat: extension activate — register commands and lifecycle"
```

---

## Task 8: 编译验证

**Files:**
- No new files

- [ ] **Step 1: 运行全部单元测试**

```bash
cd /Users/ryan1/Claude/plugins/astock-vscode
npx jest
```

Expected: PASS — 所有测试绿灯，0 failures。

- [ ] **Step 2: TypeScript 编译**

```bash
npx tsc -p tsconfig.json --noEmit
```

Expected: 无输出（无类型错误）。

- [ ] **Step 3: 生成 out/ 目录**

```bash
npm run compile
```

Expected: `out/` 目录生成，包含 `extension.js`, `StockService.js` 等编译产物。

- [ ] **Step 4: 确认 out/extension.js 存在**

```bash
ls out/
```

Expected: 输出包含 `extension.js`, `StockService.js`, `StockStorage.js`, `StockItem.js`, `StockTreeProvider.js`, `types.js`

- [ ] **Step 5: Final commit**

```bash
git add out/ -f
git commit -m "chore: add compiled output"
```

> **注意：** 如果想保持 `out/` 不进 git，从 `.gitignore` 确认已有 `out/` 条目，跳过此步骤改为仅提交源码。

---

## 安装和调试

编译完成后，在 VS Code 中按 `F5` 启动扩展开发主机（Extension Development Host），侧边栏资源管理器中会出现"A股行情"面板。

若提示找不到 `out/extension.js`，确保已运行 `npm run compile`。

若 `TextDecoder('gbk')` 解码失败（VS Code 打包版 Node.js ICU 数据不完整时），可回退方案是使用 `latin1` 解码 + 手动 GBK 映射，或引入 `iconv-lite`（此时需将其加入 `dependencies` 而非 `devDependencies`）。
