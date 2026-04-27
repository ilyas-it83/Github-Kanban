import * as vscode from 'vscode';
import { KanbanViewProvider } from './kanbanViewProvider';
import { GitHubApiClient } from './github/api';
import { registerAuthListeners } from './github/auth';

export function activate(context: vscode.ExtensionContext) {
  const apiClient = new GitHubApiClient();
  const provider = new KanbanViewProvider(context.extensionUri, apiClient);

  registerAuthListeners(context);

  // Command: open the Kanban board in the editor area
  context.subscriptions.push(
    vscode.commands.registerCommand('github-kanban.openBoard', () => {
      provider.openBoard();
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
        if (e.affectsConfiguration('github-kanban.repository')) {
          apiClient.invalidateCache();
          provider.refresh();
        }
      }
    })
  );

  // Auto-open the board on activation
  provider.openBoard();
}

export function deactivate() {
  // Cleanup handled by disposables in context.subscriptions
}
