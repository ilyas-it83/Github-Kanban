import { useState, useCallback, useRef } from 'react';
import { BoardState } from '../types';
import { BoardColumn, ExtensionToWebviewMessage, FilterCriteria, GitHubIssue, WebviewToExtensionMessage } from '../../shared/types';
import { useVSCodeAPI } from './useVSCodeAPI';

const initialState: BoardState = {
  columns: [],
  loading: true,
  error: null,
  filters: {},
  selectedIssue: null,
};

export function useBoard() {
  const [state, setState] = useState<BoardState>(initialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  const handleMessage = useCallback((message: ExtensionToWebviewMessage) => {
    switch (message.type) {
      case 'issuesLoaded':
      case 'boardRefreshed':
      case 'issuesFiltered':
        setState((s) => ({ ...s, columns: message.columns, loading: false, error: null }));
        break;
      case 'issueMoved':
        if (!message.success) {
          // Revert optimistic update by requesting fresh data
          postMessage({ type: 'refreshBoard' });
        }
        break;
      case 'issueAssigned':
        if (message.success) {
          // Refresh to get updated assignee data
          postMessage({ type: 'refreshBoard' });
        }
        break;
      case 'repoInfoLoaded':
        // Handled by App if needed
        break;
      case 'issueExecuted':
        if (!message.success) {
          setState((s) => ({ ...s, error: message.message ?? `Failed to execute issue via ${message.mode}` }));
        }
        break;
      case 'error':
        setState((s) => ({ ...s, error: message.message, loading: false }));
        break;
    }
  }, []);

  const { postMessage } = useVSCodeAPI(handleMessage);

  // Request initial data on first render
  const initialized = useRef(false);
  if (!initialized.current) {
    initialized.current = true;
    // Defer to avoid calling during render
    setTimeout(() => postMessage({ type: 'getIssues' }), 0);
    // Auto-retry if no response within 10 seconds
    setTimeout(() => {
      if (stateRef.current.loading && stateRef.current.columns.length === 0) {
        postMessage({ type: 'refreshBoard' });
      }
    }, 10_000);
  }

  const moveIssue = useCallback((issueNumber: number, fromColumn: string, toColumn: string) => {
    if (fromColumn === toColumn) return;

    // Optimistic update
    setState((s) => {
      const movedIssue = s.columns
        .find((c) => c.title === fromColumn)
        ?.issues.find((i) => i.number === issueNumber);

      if (!movedIssue) return s;

      const columns = s.columns.map((col) => {
        if (col.title === fromColumn) {
          return { ...col, issues: col.issues.filter((i) => i.number !== issueNumber) };
        }
        if (col.title === toColumn) {
          return { ...col, issues: [...col.issues, movedIssue] };
        }
        return col;
      });
      return { ...s, columns };
    });

    postMessage({ type: 'moveIssue', issueNumber, fromColumn, toColumn });
  }, [postMessage]);

  const assignIssue = useCallback((issueNumber: number, assignee: string) => {
    postMessage({ type: 'assignIssue', issueNumber, assignee });
  }, [postMessage]);

  const refresh = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    postMessage({ type: 'refreshBoard' });
  }, [postMessage]);

  const setFilters = useCallback((filters: FilterCriteria) => {
    setState((s) => ({ ...s, filters }));
    postMessage({ type: 'filterIssues', filters });
  }, [postMessage]);

  const selectIssue = useCallback((issue: GitHubIssue | null) => {
    setState((s) => ({ ...s, selectedIssue: issue }));
  }, []);

  const openIssueExternal = useCallback((issueNumber: number) => {
    postMessage({ type: 'openIssue', issueNumber });
  }, [postMessage]);

  const executeIssue = useCallback((issueNumber: number, title: string, body: string, mode: 'copilot-chat' | 'github-cli' | 'github-cloud') => {
    postMessage({ type: 'executeIssue', issueNumber, issueTitle: title, issueBody: body, mode });
  }, [postMessage]);

  return {
    ...state,
    moveIssue,
    assignIssue,
    refresh,
    setFilters,
    selectIssue,
    openIssueExternal,
    executeIssue,
    postMessage,
  };
}
