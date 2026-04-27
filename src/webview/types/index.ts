import { BoardColumn, FilterCriteria, GitHubIssue, WebviewToExtensionMessage } from '../../shared/types';

/** VS Code webview API interface */
export interface VSCodeAPI {
  postMessage(message: WebviewToExtensionMessage): void;
  getState<T>(): T | undefined;
  setState<T>(state: T): T;
}

/** Board state managed in the webview */
export interface BoardState {
  columns: BoardColumn[];
  loading: boolean;
  error: string | null;
  filters: FilterCriteria;
  selectedIssue: GitHubIssue | null;
}

/** Drag-and-drop context */
export interface DragContext {
  issueNumber: number;
  sourceColumn: string;
}

/** Drag-and-drop visual state for a column */
export interface DropTargetState {
  columnId: string;
  isOver: boolean;
}
