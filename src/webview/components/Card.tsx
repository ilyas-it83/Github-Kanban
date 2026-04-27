import React from 'react';
import { GitHubIssue } from '../../shared/types';

interface CardProps {
  issue: GitHubIssue;
  columnTitle: string;
  onDragStart: (e: React.DragEvent, issueNumber: number, sourceColumn: string) => void;
  onDragEnd: (e: React.DragEvent) => void;
  onOpen: (issue: GitHubIssue) => void;
}

/** Determines if text should be light or dark for a given background hex color */
function contrastColor(hex: string): string {
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#000000' : '#ffffff';
}

function isCopilotAssigned(issue: GitHubIssue): boolean {
  return issue.assignees.some((a) => a.login.toLowerCase() === 'copilot');
}

export const Card: React.FC<CardProps> = ({ issue, columnTitle, onDragStart, onDragEnd, onOpen }) => {
  const hasCopilot = isCopilotAssigned(issue);
  const bodyPreview = issue.body
    ? issue.body.replace(/[#*`>\-\[\]]/g, '').trim().substring(0, 120)
    : '';

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(issue);
    }
  };

  return (
    <div
      className="kanban-card"
      draggable
      onDragStart={(e) => onDragStart(e, issue.number, columnTitle)}
      onDragEnd={onDragEnd}
      onClick={() => onOpen(issue)}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`Issue #${issue.number}: ${issue.title}`}
      aria-grabbed={false}
    >
      <div className="card-header">
        <span className="card-number">#{issue.number}</span>
        {hasCopilot && <span className="card-copilot-badge" title="Assigned to Copilot">🤖</span>}
      </div>
      <div className="card-title">{issue.title}</div>
      {bodyPreview && (
        <div className="card-body-preview">{bodyPreview}</div>
      )}
      {issue.labels.length > 0 && (
        <div className="card-labels">
          {issue.labels.map((label) => (
            <span
              key={label.id}
              className="card-label"
              style={{
                backgroundColor: `#${label.color}`,
                color: contrastColor(label.color),
              }}
            >
              {label.name}
            </span>
          ))}
        </div>
      )}
      {issue.assignees.length > 0 && (
        <div className="card-assignees">
          {issue.assignees.map((user) => (
            user.login.toLowerCase() === 'copilot' ? (
              <span key={user.login} className="card-avatar card-avatar-copilot" title="@copilot">
                🤖
              </span>
            ) : (
              <img
                key={user.login}
                className="card-avatar"
                src={user.avatarUrl}
                alt={`@${user.login}`}
                title={`@${user.login}`}
              />
            )
          ))}
        </div>
      )}
    </div>
  );
};
