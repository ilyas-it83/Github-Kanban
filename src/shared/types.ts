// Shared types between extension host and webview.
// This file is the single source of truth for the message protocol.

// ─── Domain Types ───────────────────────────────────────────────

export interface GitHubLabel {
  id: number;
  name: string;
  color: string;
  description?: string;
}

export interface GitHubUser {
  login: string;
  avatarUrl: string;
}

export interface GitHubIssue {
  id: number;
  number: number;
  title: string;
  body: string;
  state: 'open' | 'closed';
  labels: GitHubLabel[];
  assignees: GitHubUser[];
  milestone?: string;
  createdAt: string;
  updatedAt: string;
  htmlUrl: string;
}

export interface RepoInfo {
  owner: string;
  repo: string;
  fullName: string;
  defaultBranch: string;
}

export interface BoardColumn {
  id: string;
  title: string;
  issues: GitHubIssue[];
}

export interface FilterCriteria {
  label?: string;
  assignee?: string;
  milestone?: string;
  search?: string;
}

// ─── Message Protocol ───────────────────────────────────────────
// Every message has a `type` discriminator. Messages flow in two directions:
//   Webview → Extension (requests)
//   Extension → Webview (responses/events)

// Webview → Extension (requests)
export type IssueExecutionMode = 'copilot-chat' | 'github-cli' | 'github-cloud';

export type WebviewToExtensionMessage =
  | { type: 'getIssues' }
  | { type: 'moveIssue'; issueNumber: number; fromColumn: string; toColumn: string }
  | { type: 'assignIssue'; issueNumber: number; assignee: string }
  | { type: 'filterIssues'; filters: FilterCriteria }
  | { type: 'refreshBoard' }
  | { type: 'getRepoInfo' }
  | { type: 'openIssue'; issueNumber: number }
  | { type: 'openSettings' }
  | { type: 'executeIssue'; issueNumber: number; issueTitle: string; issueBody: string; mode: 'copilot-chat' | 'github-cli' | 'github-cloud' };

// Extension → Webview (responses/events)
export type ExtensionToWebviewMessage =
  | { type: 'issuesLoaded'; columns: BoardColumn[] }
  | { type: 'issueMoved'; issueNumber: number; toColumn: string; success: boolean }
  | { type: 'issueAssigned'; issueNumber: number; assignee: string; success: boolean }
  | { type: 'issuesFiltered'; columns: BoardColumn[] }
  | { type: 'boardRefreshed'; columns: BoardColumn[] }
  | { type: 'repoInfoLoaded'; info: RepoInfo }
  | { type: 'error'; message: string }
  | { type: 'issueExecuted'; issueNumber: number; mode: string; success: boolean; message?: string };
