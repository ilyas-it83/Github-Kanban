import React, { useState, useCallback } from 'react';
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
    executeIssue,
    postMessage,
  } = useBoard();

  const {
    isDragging,
    dragContext,
    dragOverColumn,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragEnter,
    handleDragLeave,
    handleDrop,
  } = useDragDrop(moveIssue);

  const [dropZoneHover, setDropZoneHover] = useState<string | null>(null);

  // Find the issue being dragged to pass its content to executeIssue
  const findDraggedIssue = useCallback((): GitHubIssue | null => {
    if (!dragContext) return null;
    for (const col of columns) {
      const found = col.issues.find((i) => i.number === dragContext.issueNumber);
      if (found) return found;
    }
    return null;
  }, [dragContext, columns]);

  const handleDropZoneDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDropZoneDrop = useCallback((e: React.DragEvent, target: 'copilot-chat' | 'github-cli') => {
    e.preventDefault();
    setDropZoneHover(null);
    const issue = findDraggedIssue();
    if (issue) {
      executeIssue(issue.number, issue.title, issue.body, target);
    }
  }, [findDraggedIssue, executeIssue]);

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
            <br />
            Required labels: <code>todo</code>, <code>in-progress</code>, <code>in-review</code>, <code>done</code>
          </p>
          <button onClick={refresh} className="retry-btn">Refresh Board</button>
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
          onExecute={executeIssue}
        />
      )}

      {/* Drop zones that appear when dragging a card */}
      {isDragging && (
        <div className="drop-zones">
          <div
            className={`drop-zone drop-zone-chat ${dropZoneHover === 'chat' ? 'drop-zone-active' : ''}`}
            onDragOver={handleDropZoneDragOver}
            onDragEnter={() => setDropZoneHover('chat')}
            onDragLeave={() => setDropZoneHover(null)}
            onDrop={(e) => handleDropZoneDrop(e, 'copilot-chat')}
          >
            <span className="drop-zone-icon">💬</span>
            <span className="drop-zone-label">Drop to open in Copilot Chat</span>
          </div>
          <div
            className={`drop-zone drop-zone-cli ${dropZoneHover === 'cli' ? 'drop-zone-active' : ''}`}
            onDragOver={handleDropZoneDragOver}
            onDragEnter={() => setDropZoneHover('cli')}
            onDragLeave={() => setDropZoneHover(null)}
            onDrop={(e) => handleDropZoneDrop(e, 'github-cli')}
          >
            <span className="drop-zone-icon">⚡</span>
            <span className="drop-zone-label">Drop to open in Terminal (gh CLI)</span>
          </div>
        </div>
      )}
    </div>
  );
};
