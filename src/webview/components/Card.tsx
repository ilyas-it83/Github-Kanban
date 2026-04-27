import React from 'react';
import { GitHubIssue } from '../../shared/types';
import { getReadableLabelTextColor } from '../utils/color';

interface CardProps {
  issue: GitHubIssue;
  columnTitle: string;
  onDragStart: (e: React.DragEvent, issueNumber: number, sourceColumn: string) => void;
  onDragEnd: (e: React.DragEvent) => void;
  onOpen: (issue: GitHubIssue) => void;
}

function isCopilotAssigned(issue: GitHubIssue): boolean {
  return issue.assignees.some((a) => a.login.toLowerCase() === 'copilot');
}

export const Card: React.FC<CardProps> = ({ issue, columnTitle, onDragStart, onDragEnd, onOpen }) => {
  const hasCopilot = isCopilotAssigned(issue);
  const bodyPreview = issue.body
    ? issue.body.replace(/[[\]#*`>-]/g, '').trim().substring(0, 120)
    : '';

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(issue);
    }
  };

  // Build rich text payload for external drag targets (terminal, chat)
  const issueContent = [
    `GitHub Issue #${issue.number}: ${issue.title}`,
    '',
    issue.body || '(No description)',
    '',
    `Labels: ${issue.labels.map((l) => l.name).join(', ') || 'None'}`,
    `Assignees: ${issue.assignees.map((a) => `@${a.login}`).join(', ') || 'None'}`,
    `URL: ${issue.htmlUrl}`,
  ].join('\n');

  const handleCardDragStart = (e: React.DragEvent) => {
    // Set text/plain so external drop targets (terminal, chat) receive issue content
    e.dataTransfer.setData('text/plain', issueContent);
    e.dataTransfer.effectAllowed = 'copyMove';
    // Also invoke the column-level drag handler for board reordering
    onDragStart(e, issue.number, columnTitle);
  };

  return (
    <div
      className="kanban-card"
      draggable
      onDragStart={handleCardDragStart}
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
                color: getReadableLabelTextColor(label.color),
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
