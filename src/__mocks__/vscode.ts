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
  tooltip?: string | MarkdownString;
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

export class MarkdownString {
  constructor(public value: string) {}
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
