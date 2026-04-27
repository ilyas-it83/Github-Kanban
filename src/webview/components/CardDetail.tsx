import React, { useState } from 'react';
import { GitHubIssue } from '../../shared/types';
import { getReadableLabelTextColor } from '../utils/color';

type ExecutionMode = 'copilot-chat' | 'github-cli' | 'github-cloud';

interface CardDetailProps {
  issue: GitHubIssue;
  onClose: () => void;
  onAssign: (issueNumber: number, assignee: string) => void;
  onOpenExternal: (issueNumber: number) => void;
  onExecute: (issueNumber: number, title: string, body: string, mode: ExecutionMode) => void;
}

const EXECUTION_MODES: { mode: ExecutionMode; icon: string; title: string; desc: string }[] = [
  { mode: 'copilot-chat', icon: '💬', title: 'Copilot Chat', desc: 'Open in Copilot Chat for AI-assisted development' },
  { mode: 'github-cli', icon: '⚡', title: 'GitHub CLI', desc: 'Create branch & checkout locally with gh issue develop' },
  { mode: 'github-cloud', icon: '☁️', title: 'GitHub Cloud', desc: 'Assign to @copilot for autonomous development' },
];

export const CardDetail: React.FC<CardDetailProps> = ({ issue, onClose, onAssign, onOpenExternal, onExecute }) => {
  const isCopilotAssigned = issue.assignees.some((a) => a.login.toLowerCase() === 'copilot');
  const [launchingMode, setLaunchingMode] = useState<ExecutionMode | null>(null);

  const handleExecute = (mode: ExecutionMode) => {
    setLaunchingMode(mode);
    onExecute(issue.number, issue.title, issue.body, mode);
    setTimeout(() => setLaunchingMode(null), 1500);
  };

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
                      color: getReadableLabelTextColor(l.color),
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

        <div className="card-detail-actions card-detail-assign-row">
          <button
            className="assign-copilot-btn"
            onClick={() => onAssign(issue.number, 'copilot')}
            disabled={isCopilotAssigned}
          >
            {isCopilotAssigned ? '🤖 Assigned to @copilot' : '🤖 Assign to @copilot'}
          </button>
        </div>

        <div className="execute-section">
          <div className="execute-section-header">
            <span>Work on this Issue</span>
          </div>
          {EXECUTION_MODES.map(({ mode, icon, title, desc }) => (
            <button
              key={mode}
              className="execute-btn"
              onClick={() => handleExecute(mode)}
              disabled={launchingMode !== null}
            >
              <span className="execute-btn-icon">{icon}</span>
              <span className="execute-btn-info">
                <span className="execute-btn-title">
                  {launchingMode === mode ? 'Launching…' : title}
                </span>
                <span className="execute-btn-desc">{desc}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="card-detail-actions">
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
