import * as vscode from 'vscode';
import {
  WebviewToExtensionMessage,
  ExtensionToWebviewMessage,
  BoardColumn,
} from '../../shared/types';
import { StateStore } from '../state/store';

/**
 * Type-safe message handler registry for extension host.
 * Maps incoming webview messages to handler functions.
 */
export type MessageHandlerFn = (
  message: WebviewToExtensionMessage
) => Promise<ExtensionToWebviewMessage | void>;

type HandlerMap = {
  [K in WebviewToExtensionMessage['type']]: (
    message: Extract<WebviewToExtensionMessage, { type: K }>
  ) => Promise<ExtensionToWebviewMessage | void>;
};

/**
 * Creates a typed message protocol handler that dispatches
 * webview messages to the appropriate handler function.
 */
export function createMessageHandler(store: StateStore): MessageHandlerFn {
  const handlers: HandlerMap = {
    async getIssues() {
      const columns = await store.getColumns(false);
      return { type: 'issuesLoaded', columns };
    },

    async refreshBoard() {
      store.invalidateCache();
      const columns = await store.getColumns(true);
      return { type: 'boardRefreshed', columns };
    },

    async moveIssue(message) {
      await store.moveIssue(message.issueNumber, message.fromColumn, message.toColumn);
      return {
        type: 'issueMoved',
        issueNumber: message.issueNumber,
        toColumn: message.toColumn,
        success: true,
      };
    },

    async assignIssue(message) {
      await store.client.assignIssue(
        store.owner,
        store.repo,
        message.issueNumber,
        [message.assignee]
      );
      return {
        type: 'issueAssigned',
        issueNumber: message.issueNumber,
        assignee: message.assignee,
        success: true,
      };
    },

    async filterIssues(message) {
      store.setFilters(message.filters);
      // Ensure we have data loaded
      await store.getColumns(false);
      const columns = store.getFilteredColumns(message.filters);
      return { type: 'issuesFiltered', columns };
    },

    async getRepoInfo() {
      const info = await store.client.getRepoInfo(store.owner, store.repo);
      return { type: 'repoInfoLoaded', info };
    },

    async openIssue(message) {
      const url = `https://github.com/${store.owner}/${store.repo}/issues/${message.issueNumber}`;
      await vscode.env.openExternal(vscode.Uri.parse(url));
      return undefined;
    },

    async openSettings() {
      await vscode.commands.executeCommand(
        'workbench.action.openSettings',
        'github-kanban.repository'
      );
      return undefined;
    },

    async executeIssue(message) {
      const { issueNumber, issueTitle, issueBody, mode } = message;

      switch (mode) {
        case 'copilot-chat': {
          const query = `Work on GitHub issue #${issueNumber}: ${issueTitle}\n\n${issueBody}`;
          try {
            await vscode.commands.executeCommand('workbench.action.chat.open', { query });
          } catch {
            // Fallback for older VS Code versions
            await vscode.commands.executeCommand('workbench.panel.chat.view.copilot.focus');
          }
          return {
            type: 'issueExecuted' as const,
            issueNumber,
            mode,
            success: true,
            message: `Opened issue #${issueNumber} in Copilot Chat`,
          };
        }

        case 'github-cli': {
          const terminal = vscode.window.createTerminal({ name: `GitHub Issue #${issueNumber}` });
          terminal.sendText(`gh issue develop ${issueNumber} --checkout`);
          terminal.show();
          return {
            type: 'issueExecuted' as const,
            issueNumber,
            mode,
            success: true,
            message: `Running gh issue develop for #${issueNumber}`,
          };
        }

        case 'github-cloud': {
          await store.client.assignIssue(store.owner, store.repo, issueNumber, ['copilot']);
          await store.client.createComment(
            store.owner,
            store.repo,
            issueNumber,
            '🤖 This issue has been assigned to **@copilot** for autonomous cloud-based development via GitHub Kanban Board.'
          );
          return {
            type: 'issueExecuted' as const,
            issueNumber,
            mode,
            success: true,
            message: `Issue #${issueNumber} assigned to @copilot for autonomous development`,
          };
        }
      }
    },
  };

  return async (message: WebviewToExtensionMessage): Promise<ExtensionToWebviewMessage | void> => {
    const handler = handlers[message.type] as (msg: WebviewToExtensionMessage) => Promise<ExtensionToWebviewMessage | void>;
    if (!handler) {
      return { type: 'error', message: `Unknown message type: ${message.type}` };
    }

    try {
      return await handler(message);
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      let errorMessage = err instanceof Error ? err.message : 'An unexpected error occurred';
      if (status === 401) {
        errorMessage = 'GitHub authentication expired. Please re-authenticate (Cmd+Shift+P → "GitHub: Sign Out" then reopen board).';
      } else if (status === 404) {
        errorMessage = `Repository not found. Check your github-kanban.repository setting.`;
      } else if (status === 403) {
        errorMessage = 'GitHub API rate limit exceeded. Please wait a moment and refresh.';
      }
      console.error(`[GitHub Kanban] Error handling ${message.type}:`, err);
      return { type: 'error', message: errorMessage };
    }
  };
}

export { WebviewToExtensionMessage, ExtensionToWebviewMessage };
