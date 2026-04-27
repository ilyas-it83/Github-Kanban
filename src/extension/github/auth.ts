import * as vscode from 'vscode';

const GITHUB_AUTH_PROVIDER_ID = 'github';
const SCOPES = ['repo'];

let cachedToken: string | null = null;

/**
 * Authenticates with GitHub using VS Code's built-in auth provider.
 * Returns an OAuth token for use with Octokit.
 */
export async function getGitHubToken(): Promise<string> {
  if (cachedToken) {
    return cachedToken;
  }

  const session = await vscode.authentication.getSession(
    GITHUB_AUTH_PROVIDER_ID,
    SCOPES,
    { createIfNone: true }
  );

  if (!session) {
    throw new Error(
      'GitHub authentication failed. Please sign in to GitHub in VS Code.'
    );
  }

  cachedToken = session.accessToken;
  return cachedToken;
}

/**
 * Checks if user is authenticated without forcing sign-in.
 * Returns true if a session exists, false otherwise.
 */
export async function ensureAuthenticated(): Promise<boolean> {
  try {
    const session = await vscode.authentication.getSession(
      GITHUB_AUTH_PROVIDER_ID,
      SCOPES,
      { createIfNone: false }
    );

    if (session) {
      cachedToken = session.accessToken;
      return true;
    }

    // Prompt user
    const action = await vscode.window.showWarningMessage(
      'GitHub Kanban requires GitHub authentication.',
      'Sign In'
    );

    if (action === 'Sign In') {
      const newSession = await vscode.authentication.getSession(
        GITHUB_AUTH_PROVIDER_ID,
        SCOPES,
        { createIfNone: true }
      );
      if (newSession) {
        cachedToken = newSession.accessToken;
        return true;
      }
    }

    return false;
  } catch (err) {
    vscode.window.showErrorMessage(
      `GitHub authentication error: ${err instanceof Error ? err.message : 'Unknown error'}`
    );
    return false;
  }
}

/**
 * Clears cached token, forcing re-authentication on next API call.
 */
export function clearTokenCache(): void {
  cachedToken = null;
}

/**
 * Listens for authentication session changes and clears cache when needed.
 */
export function registerAuthListeners(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.authentication.onDidChangeSessions((e) => {
      if (e.provider.id === GITHUB_AUTH_PROVIDER_ID) {
        clearTokenCache();
      }
    })
  );
}
