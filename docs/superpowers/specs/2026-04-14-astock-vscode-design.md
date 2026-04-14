# A-Share Market Watcher - VS Code Extension Design

Date: 2026-04-14
Project path: /Users/ryan1/Claude/plugins/astock-vscode/

---

## Overview

This VS Code extension shows live A-share stock quotes in a sidebar TreeView. Users can add and remove stocks from a watchlist and reorder them with drag and drop. Quote data refreshes every 5 seconds and comes from the Sina Finance public API.

---

## Functional Requirements

- Add an A-Share Quotes panel to the VS Code explorer area.
- Show stock name, stock code, current price, and percent change on each row.
- Support two color themes: red-for-gain green-for-loss, and plain text mode.
- Allow adding a stock by entering either a 6-digit code or a prefixed code such as `sh600519`.
- Show an inline remove action when hovering a stock item.
- Support drag-and-drop reordering with persistent storage.
- Refresh quote data automatically every 5 seconds.
- Provide a manual refresh action in the view toolbar.

---

## Tech Stack

- Language: TypeScript
- Runtime: VS Code Extension Host on Node.js
- UI: Native VS Code TreeView with `TreeDataProvider` and `TreeDragAndDropController`
- Data source: Sina Finance API at `https://hq.sinajs.cn/list=...`
- Encoding: `TextDecoder('gbk')` built into Node.js 18+
- Persistence: `vscode.ExtensionContext.globalState`

---

## File Structure

```text
astock-vscode/
├── src/
│   ├── extension.ts          # Extension entrypoint: activation, commands, provider wiring
│   ├── types.ts              # StockQuote type definitions
│   ├── StockService.ts       # Sina Finance requests and GBK response parsing
│   ├── StockStorage.ts       # Watchlist persistence in globalState
│   ├── StockItem.ts          # TreeItem subclass for a single stock row
│   └── StockTreeProvider.ts  # TreeDataProvider, drag-and-drop, auto refresh
├── package.json              # Extension manifest
└── tsconfig.json
```

Module dependencies:

```text
extension.ts
  ├── StockTreeProvider <- StockItem
  │       └── StockStorage
  └── StockService (called by StockTreeProvider)
```

---

## Data Model

### types.ts

```typescript
interface StockQuote {
  code: string;          // Full code, for example "sh600519"
  name: string;          // Stock name, for example "Kweichow Moutai"
  currentPrice: number;
  change: number;        // Absolute price change
  changePercent: number; // Percentage change, for example 2.35 means +2.35%
  updatedAt: number;     // Date.now()
}
```

### Persistence Format

`globalState` uses key `astock.watchlist` with an ordered array of strings:

```json
["sh600519", "sz000858", "sz300750"]
```

---

## API Specification

Request:

```text
GET https://hq.sinajs.cn/list=sh600519,sz000858
Headers:
  Referer: https://finance.sina.com.cn
  User-Agent: Mozilla/5.0
```

Response in GBK encoding:

```text
var hq_str_sh600519="Kweichow Moutai,1700.00,1698.00,1720.00,1725.00,1695.00,...";
```

Field mapping:

| Index | Field |
|------|------|
| 0 | Stock name |
| 1 | Open price |
| 2 | Previous close |
| 3 | Current price |
| 4 | High price |
| 5 | Low price |
| 8 | Volume |
| 9 | Turnover |

Percent change formula:

```text
changePercent = (currentPrice - closePrice) / closePrice * 100
```

Automatic market detection rules:

| Input prefix | Market |
|-----------|---------|
| `6` | Shanghai as `sh` |
| `0` or `3` | Shenzhen as `sz` |
| `4` or `8` | Beijing as `bj` |
| `sh` / `sz` / `bj` | Use directly |

---

## TreeView Interaction Design

### Stock Row Layout

```text
Kweichow Moutai  sh600519          1820.00  +2.35%  trash
```

- `label`: stock name, or the code before data is loaded
- `description`: `1820.00  +2.35%`
- `iconPath`: controlled by the selected color theme
- `tooltip`: current price, change percent, and last updated time
- Inline action: `trash` icon shown on hover to remove the stock

### Toolbar Actions

Declared in the `view/title` menu group in `package.json`:

- `$(add)` for `astock.addStock`
- `$(refresh)` for `astock.refresh`

### Add Stock Flow

1. Open `showInputBox` with a prompt such as `Enter a stock code, for example 600519 or sh600519`.
2. Validate either a 6-digit code or a code prefixed with `sh`, `sz`, or `bj`.
3. Reject duplicates with `showWarningMessage`.
4. Append the stock to the watchlist and refresh immediately.

### Drag-and-Drop Reordering

- Implement `TreeDragAndDropController` via `handleDrag` and `handleDrop`.
- Use MIME type `application/vnd.astock.code`.
- Persist the new order through `StockStorage` and refresh the tree afterward.

### Auto Refresh

- Start `setInterval(5000)` when the extension activates.
- Each refresh calls `StockService.fetchQuotes(codes)`, updates the in-memory cache, and fires `_onDidChangeTreeData`.
- Clear the timer when the extension deactivates.

---

## Error Handling

| Scenario | Handling |
|------|---------|
| Network request fails | Keep the previous data and avoid noisy prompts |
| Duplicate stock added | Show `showWarningMessage` |
| Invalid code format | Show `showErrorMessage` |
| API returns empty data | Show the code with `--` and a no-data tooltip |
| Extension deactivates | Clear the timer to avoid leaks |

---

## VS Code Configuration

Declared in `package.json` under `contributes.configuration`:

| Key | Type | Default | Meaning |
|--------|------|--------|------|
| `astock.colorTheme` | `enum` | `"redGreen"` | `redGreen` for red gain and green loss, or `plain` for neutral text |

Read it with:

```typescript
const theme = vscode.workspace.getConfiguration('astock').get<string>('colorTheme', 'redGreen');
```

When the setting changes, `vscode.workspace.onDidChangeConfiguration` should trigger a TreeView refresh so icons and presentation update immediately.

---

## Non-Functional Requirements

- Do not add runtime dependencies.
- Use Node.js built-in `https` for requests.
- Use built-in `TextDecoder('gbk')` from Node.js 18+ for decoding.
- Keep `engines.vscode` at `^1.85.0` to rely on the stable drag-and-drop API.
