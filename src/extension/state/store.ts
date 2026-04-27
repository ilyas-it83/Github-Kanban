import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { BoardColumn, GitHubIssue, FilterCriteria } from '../../shared/types';
import { GitHubApiClient } from '../github/api';

interface BoardState {
  columns: BoardColumn[];
  filters: FilterCriteria;
  owner: string;
  repo: string;
  lastFetch: number;
}

const CACHE_TTL_MS = 60_000; // 1 minute

/**
 * Manages extension-side state: columns, issue assignments, caching, and config.
 */
export class StateStore {
  private state: BoardState;
  private apiClient: GitHubApiClient;
  private issueCache: GitHubIssue[] = [];

  constructor(apiClient?: GitHubApiClient) {
    this.apiClient = apiClient ?? new GitHubApiClient();
    const { owner, repo } = this.resolveRepo();

    this.state = {
      columns: [],
      filters: {},
      owner,
      repo,
      lastFetch: 0,
    };
  }

  get owner(): string {
    return this.state.owner;
  }

  get repo(): string {
    return this.state.repo;
  }

  get columns(): BoardColumn[] {
    return this.state.columns;
  }

  get filters(): FilterCriteria {
    return this.state.filters;
  }

  get client(): GitHubApiClient {
    return this.apiClient;
  }

  setFilters(filters: FilterCriteria): void {
    this.state.filters = filters;
  }

  /** Refresh repository config from settings (or auto-detect from git) */
  refreshConfig(): void {
    const { owner, repo } = this.resolveRepo();
    this.state.owner = owner;
    this.state.repo = repo;
  }

  /** Get columns, using cache if fresh */
  async getColumns(forceRefresh: boolean = false): Promise<BoardColumn[]> {
    this.ensureRepoConfigured();

    const now = Date.now();
    if (!forceRefresh && this.issueCache.length > 0 && now - this.state.lastFetch < CACHE_TTL_MS) {
      return this.state.columns;
    }

    const issues = await this.apiClient.getIssues(this.state.owner, this.state.repo);
    this.issueCache = issues;
    this.state.lastFetch = now;
    return this.organizeIssues(issues);
  }

  /** Move an issue between columns by changing its GitHub labels */
  async moveIssue(issueNumber: number, fromColumn: string, toColumn: string): Promise<void> {
    this.ensureRepoConfigured();
    const config = vscode.workspace.getConfiguration('github-kanban');
    const labelMapping = config.get<Record<string, string>>('labelMapping', {});

    // Find the label for the source and target columns
    const sourceLabel = Object.entries(labelMapping)
      .find(([_, col]) => col === fromColumn)?.[0];
    const targetLabel = Object.entries(labelMapping)
      .find(([_, col]) => col === toColumn)?.[0];

    if (sourceLabel) {
      await this.apiClient.removeLabel(this.state.owner, this.state.repo, issueNumber, sourceLabel);
    }
    if (targetLabel) {
      await this.apiClient.addLabel(this.state.owner, this.state.repo, issueNumber, targetLabel);
    }

    // Update local cache optimistically
    this.updateLocalIssueColumn(issueNumber, sourceLabel, targetLabel);
  }

  /** Get filtered columns based on current filter criteria */
  getFilteredColumns(filters?: FilterCriteria): BoardColumn[] {
    const activeFilters = filters ?? this.state.filters;
    const { label, assignee, milestone, search } = activeFilters;

    return this.state.columns.map((col) => ({
      ...col,
      issues: col.issues.filter((issue) => {
        if (label && !issue.labels.some((l) => l.name === label)) return false;
        if (assignee && !issue.assignees.some((a) => a.login === assignee)) return false;
        if (milestone && issue.milestone !== milestone) return false;
        if (search) {
          const q = search.toLowerCase();
          if (!issue.title.toLowerCase().includes(q) && !issue.body.toLowerCase().includes(q)) {
            return false;
          }
        }
        return true;
      }),
    }));
  }

  /** Organize issues into columns based on label mapping config */
  organizeIssues(issues: GitHubIssue[]): BoardColumn[] {
    const config = vscode.workspace.getConfiguration('github-kanban');
    const columnNames = config.get<string[]>('defaultColumns', ['Todo', 'In Progress', 'In Review', 'Done']);
    const labelMapping = config.get<Record<string, string>>('labelMapping', {});

    const columns: BoardColumn[] = columnNames.map((title) => ({
      id: title.toLowerCase().replace(/\s+/g, '-'),
      title,
      issues: [],
    }));

    // Reverse map: column title → set of labels
    const columnLabels = new Map<string, Set<string>>();
    for (const [label, column] of Object.entries(labelMapping)) {
      if (!columnLabels.has(column)) {
        columnLabels.set(column, new Set());
      }
      columnLabels.get(column)!.add(label);
    }

    for (const issue of issues) {
      let placed = false;
      const issueLabels = issue.labels.map((l) => l.name.toLowerCase());

      for (const col of columns) {
        const matchLabels = columnLabels.get(col.title);
        if (matchLabels && issueLabels.some((l) => matchLabels.has(l))) {
          col.issues.push(issue);
          placed = true;
          break;
        }
      }

      // Default: first column (backlog/todo)
      if (!placed && columns.length > 0) {
        columns[0].issues.push(issue);
      }
    }

    this.state.columns = columns;
    return columns;
  }

  /** Invalidate the cache so the next getColumns() fetches fresh data */
  invalidateCache(): void {
    this.state.lastFetch = 0;
    this.issueCache = [];
    this.apiClient.invalidateCache();
  }

  // ─── Private Helpers ─────────────────────────────────────────────

  private ensureRepoConfigured(): void {
    if (!this.state.owner || !this.state.repo) {
      throw new Error(
        "No repository configured. Set 'github-kanban.repository' in VS Code settings (e.g., 'owner/repo')."
      );
    }
  }

  /** Resolve owner/repo from settings, falling back to git remote auto-detection */
  private resolveRepo(): { owner: string; repo: string } {
    const config = vscode.workspace.getConfiguration('github-kanban');
    const repoSetting = config.get<string>('repository', '');

    if (repoSetting.includes('/')) {
      const [owner, repo] = repoSetting.split('/');
      if (owner && repo) {
        return { owner, repo };
      }
    }

    // Auto-detect from git remote
    const detected = this.detectRepoFromGit();
    if (detected) {
      return detected;
    }

    return { owner: '', repo: '' };
  }

  /** Try to extract owner/repo from the workspace's git remote URL */
  private detectRepoFromGit(): { owner: string; repo: string } | null {
    try {
      const folders = vscode.workspace.workspaceFolders;
      if (!folders || folders.length === 0) {
        return null;
      }

      const workspacePath = folders[0].uri.fsPath;
      const gitConfigPath = path.join(workspacePath, '.git', 'config');

      if (!fs.existsSync(gitConfigPath)) {
        return null;
      }

      const gitConfig = fs.readFileSync(gitConfigPath, 'utf-8');

      // Match remote "origin" URL in git config
      const remoteMatch = gitConfig.match(
        /\[remote\s+"origin"\][^[]*url\s*=\s*(.+)/m
      );
      if (!remoteMatch) {
        return null;
      }

      const url = remoteMatch[1].trim();
      return StateStore.parseGitRemoteUrl(url);
    } catch {
      return null;
    }
  }

  /** Parse owner/repo from HTTPS or SSH git remote URLs */
  static parseGitRemoteUrl(url: string): { owner: string; repo: string } | null {
    // HTTPS: https://github.com/owner/repo.git
    const httpsMatch = url.match(/github\.com[/:]([^/]+)\/([^/.]+?)(?:\.git)?$/);
    if (httpsMatch) {
      return { owner: httpsMatch[1], repo: httpsMatch[2] };
    }

    // SSH: git@github.com:owner/repo.git
    const sshMatch = url.match(/git@github\.com:([^/]+)\/([^/.]+?)(?:\.git)?$/);
    if (sshMatch) {
      return { owner: sshMatch[1], repo: sshMatch[2] };
    }

    return null;
  }


  private updateLocalIssueColumn(issueNumber: number, removeLabel?: string, addLabel?: string): void {
    // Find and move the issue in local state
    let movedIssue: GitHubIssue | undefined;

    for (const col of this.state.columns) {
      const idx = col.issues.findIndex((i) => i.number === issueNumber);
      if (idx !== -1) {
        movedIssue = col.issues[idx];
        col.issues.splice(idx, 1);
        break;
      }
    }

    if (!movedIssue) return;

    // Update labels on the issue object
    if (removeLabel) {
      movedIssue.labels = movedIssue.labels.filter(
        (l) => l.name.toLowerCase() !== removeLabel.toLowerCase()
      );
    }
    if (addLabel) {
      movedIssue.labels.push({ id: 0, name: addLabel, color: '000000' });
    }

    // Re-place in new column
    const config = vscode.workspace.getConfiguration('github-kanban');
    const labelMapping = config.get<Record<string, string>>('labelMapping', {});

    if (addLabel && labelMapping[addLabel]) {
      const targetCol = this.state.columns.find((c) => c.title === labelMapping[addLabel]);
      if (targetCol) {
        targetCol.issues.push(movedIssue);
        return;
      }
    }

    // Fallback: first column
    if (this.state.columns.length > 0) {
      this.state.columns[0].issues.push(movedIssue);
    }
  }
}
