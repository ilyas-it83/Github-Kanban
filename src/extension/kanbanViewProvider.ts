import * as vscode from 'vscode';
import {
  WebviewToExtensionMessage,
  ExtensionToWebviewMessage,
} from '../shared/types';
import { StateStore } from './state/store';
import { createMessageHandler, MessageHandlerFn } from './messages/protocol';
import { GitHubApiClient } from './github/api';

export class KanbanViewProvider {
  private panel?: vscode.WebviewPanel;
  private store: StateStore;
  private handleMessage: MessageHandlerFn;

  constructor(
    private readonly extensionUri: vscode.Uri,
    apiClient?: GitHubApiClient
  ) {
    this.store = new StateStore(apiClient);
    this.handleMessage = createMessageHandler(this.store);
  }

  get stateStore(): StateStore {
    return this.store;
  }

  /** Open or reveal the Kanban board in the main editor area */
  openBoard(): void {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.One);
      return;
    }

    this.panel = vscode.window.createWebviewPanel(
      'github-kanban.board',
      'GitHub Kanban',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [this.extensionUri],
      }
    );

    this.panel.iconPath = vscode.Uri.joinPath(this.extensionUri, 'resources', 'kanban.svg');
    this.panel.webview.html = this.getHtmlForWebview(this.panel.webview);

    this.panel.webview.onDidReceiveMessage(async (message: WebviewToExtensionMessage) => {
      const response = await this.handleMessage(message);
      if (response) {
        this.postMessage(response);
      }
    });

    this.panel.onDidDispose(() => {
      this.panel = undefined;
    });
  }

  /** Send a message to the webview */
  postMessage(message: ExtensionToWebviewMessage): void {
    this.panel?.webview.postMessage(message);
  }

  /** Trigger a board refresh from the extension side */
  async refresh(): Promise<void> {
    this.store.invalidateCache();
    const columns = await this.store.getColumns(true);
    this.postMessage({ type: 'boardRefreshed', columns });
  }

  /** Update store when config changes */
  refreshConfig(): void {
    this.store.refreshConfig();
  }

  private getHtmlForWebview(webview: vscode.Webview): string {
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.extensionUri, 'dist', 'webview.js')
    );
    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.extensionUri, 'dist', 'webview.css')
    );

    const nonce = getNonce();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src ${webview.cspSource} 'unsafe-inline'; img-src ${webview.cspSource} https:;">
  <link rel="stylesheet" href="${styleUri}">
  <title>GitHub Kanban</title>
</head>
<body>
  <div id="root"></div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function getNonce(): string {
  let text = '';
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < 32; i++) {
    text += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return text;
}
