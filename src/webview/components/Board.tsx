import React from 'react';
import { useBoard } from '../hooks/useBoard';
import { useDragDrop } from '../hooks/useDragDrop';
import { Column } from './Column';
import { CardDetail } from './CardDetail';
import { FilterBar } from './FilterBar';
import { GitHubIssue } from '../../shared/types';

export const Board: React.FC = () => {
  const {
    columns,
    loading,
    error,
    filters,
    selectedIssue,
    moveIssue,
    assignIssue,
    refresh,
    setFilters,
    selectIssue,
    openIssueExternal,
    postMessage,
  } = useBoard();

  const {
    dragOverColumn,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragEnter,
    handleDragLeave,
    handleDrop,
  } = useDragDrop(moveIssue);

  const handleOpenIssue = (issue: GitHubIssue) => {
    selectIssue(issue);
  };

  if (loading) {
    return (
      <div className="board-loading" role="status" aria-live="polite">
        <div className="loading-spinner" />
        <p>Loading board…</p>
      </div>
    );
  }

  if (error) {
    const isConfigError = error.includes('No repository configured');
    return (
      <div className="board-error" role="alert">
        <span className="error-icon">{isConfigError ? '⚙️' : '⚠️'}</span>
        <p>{error}</p>
        {isConfigError ? (
          <div className="setup-prompt">
            <p className="setup-hint">
              Set <code>github-kanban.repository</code> to <code>owner/repo</code> in your VS Code settings, or open a workspace with a GitHub git remote.
            </p>
            <button
              onClick={() => postMessage({ type: 'openSettings' })}
              className="settings-btn"
            >
              Open Settings
            </button>
          </div>
        ) : (
          <button onClick={refresh} className="retry-btn">Retry</button>
        )}
      </div>
    );
  }

  const totalIssues = columns.reduce((sum, col) => sum + col.issues.length, 0);

  return (
    <div className="kanban-board">
      <div className="board-toolbar">
        <FilterBar filters={filters} onFilterChange={setFilters} />
        <button
          className="refresh-btn"
          onClick={refresh}
          aria-label="Refresh board"
          title="Refresh board"
        >
          ↻
        </button>
      </div>

      {totalIssues === 0 ? (
        <div className="board-empty">
          <p>No issues found</p>
          <p className="board-empty-hint">
            Issues will appear here once they are labeled and assigned to columns.
          </p>
        </div>
      ) : (
        <div className="board-columns">
          {columns.map((col) => (
            <Column
              key={col.id}
              column={col}
              isDropTarget={dragOverColumn === col.id}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onDragOver={handleDragOver}
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onOpenIssue={handleOpenIssue}
            />
          ))}
        </div>
      )}

      {selectedIssue && (
        <CardDetail
          issue={selectedIssue}
          onClose={() => selectIssue(null)}
          onAssign={assignIssue}
          onOpenExternal={openIssueExternal}
        />
      )}
    </div>
  );
};
