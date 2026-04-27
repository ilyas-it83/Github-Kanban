import React from 'react';
import { GitHubIssue } from '../../shared/types';

interface CardDetailProps {
  issue: GitHubIssue;
  onClose: () => void;
  onAssign: (issueNumber: number, assignee: string) => void;
  onOpenExternal: (issueNumber: number) => void;
}

function contrastColor(hex: string): string {
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#000000' : '#ffffff';
}

export const CardDetail: React.FC<CardDetailProps> = ({ issue, onClose, onAssign, onOpenExternal }) => {
  const isCopilotAssigned = issue.assignees.some((a) => a.login.toLowerCase() === 'copilot');

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div
      className="card-detail-overlay"
      onClick={onClose}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-detail-title"
    >
      <div className="card-detail" onClick={(e) => e.stopPropagation()}>
        <div className="card-detail-header">
          <h2 id="card-detail-title">
            <span className="card-detail-number">#{issue.number}</span>
            {issue.title}
          </h2>
          <button
            className="close-btn"
            onClick={onClose}
            aria-label="Close detail view"
            autoFocus
          >
            ×
          </button>
        </div>

        <div className="card-detail-body">
          {issue.body ? (
            <pre className="card-detail-body-text">{issue.body}</pre>
          ) : (
            <p className="card-detail-no-body">No description provided.</p>
          )}
        </div>

        <div className="card-detail-meta">
          {issue.labels.length > 0 && (
            <div className="card-detail-labels">
              <span className="meta-label">Labels</span>
              <div className="card-detail-label-list">
                {issue.labels.map((l) => (
                  <span
                    key={l.id}
                    className="card-label"
                    style={{
                      backgroundColor: `#${l.color}`,
                      color: contrastColor(l.color),
                    }}
                  >
                    {l.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="card-detail-assignees">
            <span className="meta-label">Assignees</span>
            <div className="card-detail-assignee-list">
              {issue.assignees.length === 0 && (
                <span className="no-assignees">None</span>
              )}
              {issue.assignees.map((a) => (
                <span key={a.login} className="assignee-tag">
                  {a.login.toLowerCase() === 'copilot' ? '🤖 ' : ''}
                  @{a.login}
                </span>
              ))}
            </div>
          </div>

          {issue.milestone && (
            <div className="card-detail-milestone">
              <span className="meta-label">Milestone</span>
              <span className="milestone-tag">{issue.milestone}</span>
            </div>
          )}
        </div>

        <div className="card-detail-actions">
          {!isCopilotAssigned && (
            <button
              className="assign-copilot-btn"
              onClick={() => onAssign(issue.number, 'copilot')}
            >
              🤖 Assign to @copilot
            </button>
          )}
          <button
            className="open-github-btn"
            onClick={() => onOpenExternal(issue.number)}
          >
            Open in GitHub ↗
          </button>
        </div>
      </div>
    </div>
  );
};
