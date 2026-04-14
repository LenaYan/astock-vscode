# A-Share Market Watcher VS Code Extension Implementation Plan

> For agentic workers: implement this plan incrementally and keep task checkboxes updated as work progresses.

## Goal

Build a VS Code extension that displays live A-share stock quotes in a sidebar TreeView. The extension must support adding and removing stocks, drag-and-drop watchlist reordering, automatic refresh every 5 seconds, and data fetching from the Sina Finance API.

## Architecture

The implementation is split across focused TypeScript modules:

- `StockService` handles code normalization, HTTP requests, decoding, and response parsing.
- `StockStorage` persists the watchlist in `globalState`.
- `StockItem` renders a single tree row.
- `StockTreeProvider` manages tree data, refreshes, cache state, and drag-and-drop behavior.
- `extension.ts` wires commands, lifecycle hooks, and the tree view together.

The runtime should depend only on built-in VS Code and Node.js APIs.

## Tech Stack

- TypeScript 5
- VS Code Extension API `^1.85.0`
- Node.js built-in `https`
- Node.js built-in `TextDecoder('gbk')`
- Jest and ts-jest for tests

## File Inventory

| Status | Path | Responsibility |
|------|------|------|
| Create | `package.json` | Extension manifest, commands, views, and settings |
| Create | `tsconfig.json` | TypeScript compiler options |
| Create | `jest.config.js` | Jest setup and vscode mock mapping |
| Create | `.gitignore` | Ignore build artifacts and dependencies |
| Create | `src/__mocks__/vscode.ts` | Jest mock for the VS Code API |
| Create | `src/types.ts` | `StockQuote` interface |
| Create | `src/StockService.ts` | Normalization, parsing, and fetching |
| Create | `src/StockStorage.ts` | Watchlist persistence |
| Create | `src/StockItem.ts` | Tree item rendering |
| Create | `src/StockTreeProvider.ts` | Tree data provider and drag-and-drop controller |
| Create | `src/extension.ts` | Activation and command registration |
| Create | `test/stockService.test.ts` | Unit tests for service logic |
| Create | `test/stockStorage.test.ts` | Unit tests for persistence logic |
| Create | `test/stockItem.test.ts` | Unit tests for tree item rendering |
| Create | `test/stockTreeProvider.test.ts` | Unit tests for provider behavior |

## Milestones

- [ ] Scaffold package metadata, compiler config, and Jest config.
- [ ] Add a vscode mock for unit tests.
- [ ] Implement the `StockQuote` type and storage layer.
- [ ] Implement stock code normalization and Sina Finance response parsing.
- [ ] Implement quote fetching with graceful failure handling.
- [ ] Implement `StockItem` display behavior for quote and no-data states.
- [ ] Implement the `StockTreeProvider` with cache refresh and drag-and-drop reordering.
- [ ] Register commands and tree view wiring in `extension.ts`.
- [ ] Add tests for normalization, parsing, storage, item rendering, and provider behavior.
- [ ] Validate with `npm run compile` and `npm test`.

## Functional Checklist

- [ ] The explorer shows an `A-Share Quotes` view.
- [ ] The toolbar exposes add and refresh actions.
- [ ] Each row shows stock name or code, current price, and signed change percent.
- [ ] Hovering a row exposes an inline remove action.
- [ ] Adding a duplicate stock is blocked with a warning.
- [ ] Invalid stock codes are rejected with an error message.
- [ ] Drag-and-drop updates and persists the new watchlist order.
- [ ] Auto refresh starts at activation and stops cleanly at disposal.
- [ ] Failed network requests preserve the previous cache state.

## Verification

- [ ] Run `npm run compile` successfully.
- [ ] Run `npm test` successfully.
- [ ] Launch the extension with `F5` in an Extension Development Host window.
- [ ] Confirm that the tree view appears and reacts to add, remove, refresh, and reorder actions.
