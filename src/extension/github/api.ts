import { Octokit } from '@octokit/rest';
import * as vscode from 'vscode';
import { getGitHubToken, clearTokenCache } from './auth';
import { GitHubApiIssue, mapApiIssue, mapApiLabel, mapApiUser } from './types';
import { GitHubIssue, GitHubLabel, GitHubUser, RepoInfo } from '../../shared/types';

// ─── Cache Implementation ──────────────────────────────────────────

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

class ApiCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private defaultTtl: number;

  constructor(ttlMs: number = 60_000) {
    this.defaultTtl = ttlMs;
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > this.defaultTtl) {
      this.cache.delete(key);
      return null;
    }
    return entry.data as T;
  }

  set<T>(key: string, data: T): void {
    this.cache.set(key, { data, timestamp: Date.now() });
  }

  invalidate(pattern?: string): void {
    if (!pattern) {
      this.cache.clear();
      return;
    }
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
      }
    }
  }
}

// ─── Rate Limit / Retry Logic ──────────────────────────────────────

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error | undefined;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err instanceof Error ? err : new Error(String(err));
      const status = (err as { status?: number }).status;

      // Don't retry 4xx client errors (except 403 rate limit and 429)
      if (status && status >= 400 && status < 500 && status !== 403 && status !== 429) {
        throw lastError;
      }

      // Rate limited — use Retry-After header or exponential backoff
      if (status === 403 || status === 429) {
        const retryAfter = (err as { response?: { headers?: { 'retry-after'?: string } } })
          .response?.headers?.['retry-after'];
        const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : baseDelay * Math.pow(2, attempt);
        if (attempt < maxRetries) {
          await sleep(Math.min(waitMs, 60_000));
          continue;
        }
      }

      // Exponential backoff for other errors
      if (attempt < maxRetries) {
        await sleep(baseDelay * Math.pow(2, attempt));
      }
    }
  }
  throw lastError ?? new Error('Max retries exceeded');
}

// ─── GitHub API Client ─────────────────────────────────────────────

export class GitHubApiClient {
  private octokit: Octokit | null = null;
  private cache = new ApiCache(60_000);
  private outputChannel: vscode.OutputChannel;

  constructor() {
    this.outputChannel = vscode.window.createOutputChannel('GitHub Kanban');
  }

  private log(msg: string): void {
    this.outputChannel.appendLine(`[${new Date().toISOString()}] ${msg}`);
  }

  async getOctokit(): Promise<Octokit> {
    if (!this.octokit) {
      const token = await getGitHubToken();
      this.log(`Authenticated with GitHub (token length: ${token.length})`);
      this.octokit = new Octokit({ auth: token });
    }
    return this.octokit;
  }

  /** Reset the Octokit instance (e.g. on auth change) */
  resetClient(): void {
    this.octokit = null;
    clearTokenCache();
    this.cache.invalidate();
    this.log('Client reset — will re-authenticate on next call');
  }

  /** Fetch all open issues for a repository (paginated) */
  async getIssues(owner: string, repo: string, state: 'open' | 'closed' | 'all' = 'open'): Promise<GitHubIssue[]> {
    const cacheKey = `issues:${owner}/${repo}:${state}`;
    const cached = this.cache.get<GitHubIssue[]>(cacheKey);
    if (cached) {
      this.log(`Cache hit for ${cacheKey} (${cached.length} issues)`);
      return cached;
    }

    this.log(`Fetching issues for ${owner}/${repo} (state: ${state})...`);

    try {
      const octokit = await this.getOctokit();
      const issues: GitHubIssue[] = [];

      const result = await withRetry(() =>
        octokit.paginate(octokit.issues.listForRepo, {
          owner,
          repo,
          state,
          per_page: 100,
        })
      );

      this.log(`API returned ${(result as unknown[]).length} items`);

      for (const item of result as GitHubApiIssue[]) {
        // Filter out pull requests (GitHub API returns PRs as issues)
        if (item.html_url?.includes('/pull/')) continue;
        issues.push(mapApiIssue(item));
      }

      this.log(`Resolved ${issues.length} issues (PRs filtered out)`);
      this.cache.set(cacheKey, issues);
      return issues;
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      this.log(`Error fetching issues: status=${status}, message=${err instanceof Error ? err.message : String(err)}`);

      // On 401 Unauthorized, reset client and retry once
      if (status === 401) {
        this.log('Got 401 — resetting client and retrying...');
        this.resetClient();
        const octokit = await this.getOctokit();
        const result = await octokit.paginate(octokit.issues.listForRepo, {
          owner,
          repo,
          state,
          per_page: 100,
        });

        const issues: GitHubIssue[] = [];
        for (const item of result as GitHubApiIssue[]) {
          if (item.html_url?.includes('/pull/')) continue;
          issues.push(mapApiIssue(item));
        }
        this.log(`Retry succeeded: ${issues.length} issues`);
        this.cache.set(cacheKey, issues);
        return issues;
      }

      throw err;
    }
  }

  /** Fetch a single issue */
  async getIssue(owner: string, repo: string, issueNumber: number): Promise<GitHubIssue> {
    const octokit = await this.getOctokit();
    const { data } = await withRetry(() =>
      octokit.issues.get({ owner, repo, issue_number: issueNumber })
    );
    return mapApiIssue(data as unknown as GitHubApiIssue);
  }

  /** Update labels on an issue (used for column moves) */
  async updateIssueLabels(owner: string, repo: string, issueNumber: number, labels: string[]): Promise<void> {
    const octokit = await this.getOctokit();
    await withRetry(() =>
      octokit.issues.setLabels({ owner, repo, issue_number: issueNumber, labels })
    );
    this.cache.invalidate(`issues:${owner}/${repo}`);
  }

  /** Add labels to an issue */
  async addLabel(owner: string, repo: string, issueNumber: number, label: string): Promise<void> {
    const octokit = await this.getOctokit();
    await withRetry(() =>
      octokit.issues.addLabels({ owner, repo, issue_number: issueNumber, labels: [label] })
    );
    this.cache.invalidate(`issues:${owner}/${repo}`);
  }

  /** Remove a label from an issue */
  async removeLabel(owner: string, repo: string, issueNumber: number, label: string): Promise<void> {
    const octokit = await this.getOctokit();
    try {
      await withRetry(() =>
        octokit.issues.removeLabel({ owner, repo, issue_number: issueNumber, name: label })
      );
    } catch (err: unknown) {
      // 404 means label wasn't on the issue — that's fine
      if ((err as { status?: number }).status !== 404) throw err;
    }
    this.cache.invalidate(`issues:${owner}/${repo}`);
  }

  /** Assign users to an issue. Handles @copilot specially. */
  async assignIssue(owner: string, repo: string, issueNumber: number, assignees: string[]): Promise<void> {
    const octokit = await this.getOctokit();
    // Normalize @copilot → "copilot[bot]" or just "copilot"
    const normalized = assignees.map((a) => {
      if (a === '@copilot' || a === 'copilot') return 'copilot';
      return a.replace(/^@/, '');
    });

    await withRetry(() =>
      octokit.issues.addAssignees({
        owner,
        repo,
        issue_number: issueNumber,
        assignees: normalized,
      })
    );
    this.cache.invalidate(`issues:${owner}/${repo}`);
  }

  /** Get repository metadata */
  async getRepoInfo(owner: string, repo: string): Promise<RepoInfo> {
    const cacheKey = `repo:${owner}/${repo}`;
    const cached = this.cache.get<RepoInfo>(cacheKey);
    if (cached) return cached;

    const octokit = await this.getOctokit();
    const { data } = await withRetry(() => octokit.repos.get({ owner, repo }));
    const info: RepoInfo = {
      owner: data.owner.login,
      repo: data.name,
      fullName: data.full_name,
      defaultBranch: data.default_branch,
    };
    this.cache.set(cacheKey, info);
    return info;
  }

  /** Get all labels in a repository */
  async getLabels(owner: string, repo: string): Promise<GitHubLabel[]> {
    const cacheKey = `labels:${owner}/${repo}`;
    const cached = this.cache.get<GitHubLabel[]>(cacheKey);
    if (cached) return cached;

    const octokit = await this.getOctokit();
    const result = await withRetry(() =>
      octokit.paginate(octokit.issues.listLabelsForRepo, { owner, repo, per_page: 100 })
    );
    const labels = (result as Array<{ id: number; name: string; color: string; description?: string | null }>).map(mapApiLabel);
    this.cache.set(cacheKey, labels);
    return labels;
  }

  /** Get repository collaborators */
  async getCollaborators(owner: string, repo: string): Promise<GitHubUser[]> {
    const cacheKey = `collaborators:${owner}/${repo}`;
    const cached = this.cache.get<GitHubUser[]>(cacheKey);
    if (cached) return cached;

    const octokit = await this.getOctokit();
    try {
      const result = await withRetry(() =>
        octokit.paginate(octokit.repos.listCollaborators, { owner, repo, per_page: 100 })
      );
      const users = (result as Array<{ login: string; avatar_url: string }>).map(mapApiUser);
      this.cache.set(cacheKey, users);
      return users;
    } catch (err: unknown) {
      // 403 if user lacks admin access — fall back to assignees
      if ((err as { status?: number }).status === 403) {
        const result = await withRetry(() =>
          octokit.paginate(octokit.issues.listAssignees, { owner, repo, per_page: 100 })
        );
        const users = (result as Array<{ login: string; avatar_url: string }>).map(mapApiUser);
        this.cache.set(cacheKey, users);
        return users;
      }
      throw err;
    }
  }

  /** Create a comment on an issue */
  async createComment(owner: string, repo: string, issueNumber: number, body: string): Promise<void> {
    const octokit = await this.getOctokit();
    await withRetry(() =>
      octokit.issues.createComment({ owner, repo, issue_number: issueNumber, body })
    );
  }

  /** Invalidate all caches (used on refresh) */
  invalidateCache(): void {
    this.cache.invalidate();
  }
}

// ─── Legacy function exports for backward compatibility ────────────

let defaultClient: GitHubApiClient | null = null;

function getDefaultClient(): GitHubApiClient {
  if (!defaultClient) {
    defaultClient = new GitHubApiClient();
  }
  return defaultClient;
}

export function resetClient(): void {
  defaultClient?.resetClient();
  defaultClient = null;
}

export async function fetchIssues(owner: string, repo: string): Promise<GitHubIssue[]> {
  return getDefaultClient().getIssues(owner, repo);
}

export async function assignIssue(owner: string, repo: string, issueNumber: number, assignee: string): Promise<void> {
  return getDefaultClient().assignIssue(owner, repo, issueNumber, [assignee]);
}

export async function addLabel(owner: string, repo: string, issueNumber: number, label: string): Promise<void> {
  return getDefaultClient().addLabel(owner, repo, issueNumber, label);
}

export async function removeLabel(owner: string, repo: string, issueNumber: number, label: string): Promise<void> {
  return getDefaultClient().removeLabel(owner, repo, issueNumber, label);
}

export async function getRepoInfo(owner: string, repo: string): Promise<RepoInfo> {
  return getDefaultClient().getRepoInfo(owner, repo);
}
