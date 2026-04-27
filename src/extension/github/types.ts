import { GitHubIssue, GitHubLabel, GitHubUser } from '../../shared/types';

// ─── Raw GitHub API Response Types ─────────────────────────────────

export interface GitHubApiIssue {
  id: number;
  number: number;
  title: string;
  body: string | null;
  state: string;
  labels: Array<{
    id: number;
    name: string;
    color: string;
    description?: string | null;
  }>;
  assignees: Array<{
    login: string;
    avatar_url: string;
  }>;
  milestone?: { title: string } | null;
  created_at: string;
  updated_at: string;
  html_url: string;
}

export interface GitHubApiRepo {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string; avatar_url: string };
  default_branch: string;
  private: boolean;
}

export interface GitHubApiLabel {
  id: number;
  name: string;
  color: string;
  description?: string | null;
}

export interface GitHubApiUser {
  login: string;
  avatar_url: string;
  id: number;
}

// ─── Type Guards ───────────────────────────────────────────────────

export function isGitHubApiIssue(obj: unknown): obj is GitHubApiIssue {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'id' in obj &&
    'number' in obj &&
    'title' in obj &&
    'html_url' in obj
  );
}

export function isGitHubApiIssueArray(obj: unknown): obj is GitHubApiIssue[] {
  return Array.isArray(obj) && (obj.length === 0 || isGitHubApiIssue(obj[0]));
}

// ─── Transformation Functions ──────────────────────────────────────

export function mapApiIssue(issue: GitHubApiIssue): GitHubIssue {
  return {
    id: issue.id,
    number: issue.number,
    title: issue.title,
    body: issue.body ?? '',
    state: issue.state as 'open' | 'closed',
    labels: issue.labels.map(mapApiLabel),
    assignees: issue.assignees.map(mapApiUser),
    milestone: issue.milestone?.title,
    createdAt: issue.created_at,
    updatedAt: issue.updated_at,
    htmlUrl: issue.html_url,
  };
}

export function mapApiLabel(label: GitHubApiLabel | { id: number; name: string; color: string; description?: string | null }): GitHubLabel {
  return {
    id: label.id,
    name: label.name,
    color: label.color,
    description: label.description ?? undefined,
  };
}

export function mapApiUser(user: GitHubApiUser | { login: string; avatar_url: string }): GitHubUser {
  return {
    login: user.login,
    avatarUrl: user.avatar_url,
  };
}
