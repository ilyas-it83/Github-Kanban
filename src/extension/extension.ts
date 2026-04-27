import * as vscode from 'vscode';
import { KanbanViewProvider } from './kanbanViewProvider';
import { GitHubApiClient } from './github/api';
import { registerAuthListeners } from './github/auth';

export function activate(context: vscode.ExtensionContext) {
  const apiClient = new GitHubApiClient();
  const provider = new KanbanViewProvider(context.extensionUri, apiClient);

  // Register auth session listeners (clear cache on session change)
  registerAuthListeners(context);

  // Register the webview view provider
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      KanbanViewProvider.viewType,
      provider
    )
  );

  // Command: focus the board view
  context.subscriptions.push(
    vscode.commands.registerCommand('github-kanban.openBoard', () => {
      vscode.commands.executeCommand('github-kanban.boardView.focus');
    })
  );

  // Command: refresh the board
  context.subscriptions.push(
    vscode.commands.registerCommand('github-kanban.refresh', async () => {
      await provider.refresh();
    })
  );

  // Listen for configuration changes
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('github-kanban')) {
        provider.refreshConfig();
        // Trigger a refresh if the repo changed
        if (e.affectsConfiguration('github-kanban.repository')) {
          apiClient.invalidateCache();
          provider.refresh();
        }
      }
    })
  );
}

export function deactivate() {
  // Cleanup handled by disposables in context.subscriptions
}
