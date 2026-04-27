import React, { useState } from 'react';
import { GitHubUser } from '../../shared/types';

interface AssignMenuProps {
  issueNumber: number;
  currentAssignees: GitHubUser[];
  onAssign: (issueNumber: number, assignee: string) => void;
  onClose: () => void;
}

export const AssignMenu: React.FC<AssignMenuProps> = ({
  issueNumber,
  currentAssignees,
  onAssign,
  onClose,
}) => {
  const [customAssignee, setCustomAssignee] = useState('');
  const isCopilotAssigned = currentAssignees.some((a) => a.login.toLowerCase() === 'copilot');

  const handleAssign = (assignee: string) => {
    onAssign(issueNumber, assignee);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div className="assign-menu" onKeyDown={handleKeyDown} role="menu" aria-label="Assign issue">
      <div className="assign-menu-header">
        <span>Assign to:</span>
        <button className="close-btn" onClick={onClose} aria-label="Close assign menu">×</button>
      </div>

      {/* Copilot featured at top */}
      <div className="assign-menu-featured">
        <button
          className={`assign-option assign-option-copilot${isCopilotAssigned ? ' assigned' : ''}`}
          onClick={() => handleAssign('copilot')}
          disabled={isCopilotAssigned}
          role="menuitem"
        >
          <span className="assign-option-icon">🤖</span>
          <span className="assign-option-name">@copilot</span>
          {isCopilotAssigned && <span className="assign-option-check">✓</span>}
        </button>
      </div>

      {/* Current assignees */}
      {currentAssignees.length > 0 && (
        <div className="assign-menu-current">
          <span className="assign-menu-section-label">Current</span>
          {currentAssignees
            .filter((a) => a.login.toLowerCase() !== 'copilot')
            .map((a) => (
              <div key={a.login} className="assign-option assigned" role="menuitem">
                <img className="assign-option-avatar" src={a.avatarUrl} alt="" />
                <span className="assign-option-name">@{a.login}</span>
                <span className="assign-option-check">✓</span>
              </div>
            ))}
        </div>
      )}

      {/* Custom assignee input */}
      <div className="assign-menu-custom">
        <input
          type="text"
          placeholder="GitHub username"
          value={customAssignee}
          onChange={(e) => setCustomAssignee(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && customAssignee.trim()) {
              handleAssign(customAssignee.trim());
            }
          }}
          aria-label="Enter GitHub username to assign"
        />
        <button
          disabled={!customAssignee.trim()}
          onClick={() => handleAssign(customAssignee.trim())}
        >
          Assign
        </button>
      </div>
    </div>
  );
};
