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

export interface QuickPickItem {
  label: string;
  description?: string;
  detail?: string;
  picked?: boolean;
  alwaysShow?: boolean;
}

export class QuickPick<T extends QuickPickItem> {
  placeholder: string | undefined = undefined;
  title: string | undefined = undefined;
  items: T[] = [];
  busy = false;
  selectedItems: readonly T[] = [];
  value = '';

  private _changeValueListeners: Array<(v: string) => void> = [];
  private _acceptListeners: Array<() => void> = [];
  private _hideListeners: Array<() => void> = [];

  onDidChangeValue = (listener: (v: string) => void): { dispose: () => void } => {
    this._changeValueListeners.push(listener);
    return { dispose: () => {} };
  };
  onDidAccept = (listener: () => void): { dispose: () => void } => {
    this._acceptListeners.push(listener);
    return { dispose: () => {} };
  };
  onDidHide = (listener: () => void): { dispose: () => void } => {
    this._hideListeners.push(listener);
    return { dispose: () => {} };
  };

  show(): void {}
  hide(): void {
    this._hideListeners.forEach((l) => l());
  }
  dispose(): void {}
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
  showQuickPick: jest.fn(),
  createQuickPick: jest.fn().mockImplementation(() => new QuickPick()),
};
