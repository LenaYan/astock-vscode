# A股行情助手 — VS Code 插件设计文档

**日期：** 2026-04-14  
**项目路径：** `/Users/ryan1/Claude/plugins/astock-vscode/`

---

## 概述

一个 VS Code 插件，在侧边栏以 TreeView 的形式实时展示 A 股市场个股行情。用户可以添加、删除自选股，并通过拖拽调整股票顺序。行情数据每 5 秒自动刷新，来源为新浪财经免费 API。

---

## 功能需求

- 在 VS Code 活动栏新增"A股行情"面板（TreeView）
- 列表每行显示：股票名称、股票代码、当前价格、涨跌幅
- 颜色主题配置：支持"红涨绿跌"和"默认文字颜色"两种模式
- 添加股票：输入 6 位代码（自动识别沪深北市场）或带前缀代码（如 `sh600519`）
- 删除股票：悬停时出现 inline 删除按钮
- 拖拽排序：手动调整自选股顺序，持久化保存
- 自动刷新：每 5 秒拉取一次行情数据
- 手动刷新：工具栏刷新按钮

---

## 技术栈

- **语言：** TypeScript
- **运行时：** VS Code Extension Host（Node.js）
- **UI：** VS Code 原生 TreeView（`TreeDataProvider` + `TreeDragAndDropController`）
- **数据源：** 新浪财经 API（`https://hq.sinajs.cn/list=...`）
- **编码处理：** `TextDecoder('gbk')`（Node.js ≥ 18 内置，无需额外依赖）
- **持久化：** `vscode.ExtensionContext.globalState`

---

## 文件结构

```
astock-vscode/
├── src/
│   ├── extension.ts          # 插件入口：激活、注册命令和 Provider
│   ├── types.ts              # StockQuote / StockInfo 类型定义
│   ├── StockService.ts       # 新浪财经 API 请求与 GBK 解析
│   ├── StockStorage.ts       # 自选股持久化（globalState，有序数组）
│   ├── StockItem.ts          # TreeItem 子类，渲染单只股票行
│   └── StockTreeProvider.ts  # TreeDataProvider + DragAndDropController + 自动刷新
├── package.json              # 插件 manifest
└── tsconfig.json
```

**模块依赖关系（无循环依赖）：**

```
extension.ts
  ├── StockTreeProvider  ←── StockItem
  │       └── StockStorage
  └── StockService  (被 StockTreeProvider 调用)
```

---

## 数据模型

### `types.ts`

```typescript
interface StockQuote {
  code: string;          // 完整代码，如 "sh600519"
  name: string;          // 股票名称，如 "贵州茅台"
  currentPrice: number;
  change: number;        // 涨跌额
  changePercent: number; // 涨跌幅，如 2.35 表示 +2.35%
  updatedAt: number;     // Date.now()
}
```

### 持久化格式

`globalState` key `astock.watchlist`，值为有序字符串数组：

```json
["sh600519", "sz000858", "sz300750"]
```

---

## API 规格

**请求：**
```
GET https://hq.sinajs.cn/list=sh600519,sz000858
Headers:
  Referer: https://finance.sina.com.cn
  User-Agent: Mozilla/5.0
```

**响应（GBK 编码）：**
```
var hq_str_sh600519="贵州茅台,1700.00,1698.00,1720.00,1725.00,1695.00,...";
```

**字段映射：**

| 索引 | 字段 |
|------|------|
| 0 | 股票名称 |
| 1 | 今开价 |
| 2 | 昨收价 |
| 3 | 当前价 |
| 4 | 最高价 |
| 5 | 最低价 |
| 8 | 成交量（手） |
| 9 | 成交额（元） |

**涨跌幅计算：**
```
changePercent = (currentPrice - closePrice) / closePrice * 100
```

**股票代码自动识别规则：**

| 输入首字符 | 推断市场 |
|-----------|---------|
| `6` | 沪市 `sh` |
| `0`、`3` | 深市 `sz` |
| `4`、`8` | 北交所 `bj` |
| `sh`/`sz`/`bj` 前缀 | 直接使用 |

---

## TreeView 交互设计

### 每行股票显示

```
贵州茅台  sh600519          1820.00  +2.35%  🗑
```

- `label`：股票名称（数据未加载时显示代码）
- `description`：`1820.00  +2.35%`（文字前缀 `+`/`-` 表示方向）
- `iconPath`：由颜色主题配置决定：
  - **红涨绿跌模式**：`ThemeIcon('circle-filled', ThemeColor('charts.red'))` 涨，`ThemeColor('charts.green')` 跌，灰色平盘
  - **默认文字颜色模式**：不设置 iconPath（使用默认图标），仅靠 `+`/`-` 前缀区分方向
- `tooltip`：最后更新时间
- inline 按钮：`trash` 图标，仅悬停时显示，点击删除

### 工具栏按钮

在 `package.json` 的 `view/title` 菜单组中声明：
- `$(add)` 添加股票 → `astock.addStock` 命令
- `$(refresh)` 手动刷新 → `astock.refresh` 命令

### 添加股票流程

1. `showInputBox`：提示语为"输入股票代码，如 600519 或 sh600519"
2. 格式校验：6 位数字或带 sh/sz/bj 前缀
3. 重复检测：已存在则 `showWarningMessage` 提示
4. 加入列表末尾，立即触发一次刷新

### 拖拽排序

- 实现 `TreeDragAndDropController`（`handleDrag` + `handleDrop`）
- MIME type：`application/vnd.astock.code`
- 拖拽完成后更新 `StockStorage` 顺序并调用 `refresh()`

### 自动刷新

- 插件激活时启动 `setInterval(5000)`
- 每次刷新：调用 `StockService.fetchQuotes(codes)` → 更新内存缓存 → 触发 `_onDidChangeTreeData`
- 插件停用时清除定时器

---

## 错误处理

| 场景 | 处理方式 |
|------|---------|
| 网络请求失败 | 保留上次数据，tooltip 显示最后更新时间，不弹提示 |
| 添加重复股票 | `showWarningMessage` 提示"已在自选列表中" |
| 代码格式无效 | `showErrorMessage` 提示格式要求 |
| API 返回空（退市/不存在） | 显示代码 + `--` 价格，tooltip 提示"未获取到数据" |
| 插件停用 | 清除 `setInterval`，无内存泄漏 |

---

## VS Code 配置项

在 `package.json` 的 `contributes.configuration` 中声明，用户可通过 VS Code 设置界面修改：

| 配置键 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `astock.colorTheme` | `enum` | `"redGreen"` | 颜色主题：`"redGreen"`（红涨绿跌）或 `"plain"`（默认文字颜色） |

**读取方式：**
```typescript
const theme = vscode.workspace.getConfiguration('astock').get<string>('colorTheme', 'redGreen');
```

配置变更时监听 `vscode.workspace.onDidChangeConfiguration`，自动触发 TreeView 刷新（重新渲染所有 TreeItem 图标）。

---

## 非功能要求

- 不引入任何运行时依赖（不使用 `iconv-lite`、`node-fetch` 等第三方包）
- 使用 Node.js 内置 `https` 模块发请求
- 使用 Node.js ≥ 18 内置 `TextDecoder('gbk')` 处理编码
- `engines.vscode` 要求 `^1.85.0`（支持 `TreeDragAndDropController` 稳定 API）
