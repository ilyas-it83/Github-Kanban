import * as vscode from 'vscode';
import {
  WebviewToExtensionMessage,
  ExtensionToWebviewMessage,
} from '../shared/types';
import { StateStore } from './state/store';
import { createMessageHandler, MessageHandlerFn } from './messages/protocol';
import { GitHubApiClient } from './github/api';

export class KanbanViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'github-kanban.boardView';

  private view?: vscode.WebviewView;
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

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void {
    this.view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.extensionUri],
    };

    webviewView.webview.html = this.getHtmlForWebview(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(async (message: WebviewToExtensionMessage) => {
      const response = await this.handleMessage(message);
      if (response) {
        this.postMessage(response);
      }
    });
  }

  /** Send a message to the webview */
  postMessage(message: ExtensionToWebviewMessage): void {
    this.view?.webview.postMessage(message);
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

    const nonce = getNonce();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src ${webview.cspSource} 'unsafe-inline'; img-src ${webview.cspSource} https:;">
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
