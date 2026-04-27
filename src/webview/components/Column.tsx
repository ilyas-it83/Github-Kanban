import React from 'react';
import { BoardColumn, GitHubIssue } from '../../shared/types';
import { Card } from './Card';

interface ColumnProps {
  column: BoardColumn;
  isDropTarget: boolean;
  onDragStart: (e: React.DragEvent, issueNumber: number, sourceColumn: string) => void;
  onDragEnd: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent, columnId: string) => void;
  onDragEnter: (e: React.DragEvent, columnId: string) => void;
  onDragLeave: (e: React.DragEvent, columnId: string) => void;
  onDrop: (e: React.DragEvent, targetColumn: string) => void;
  onOpenIssue: (issue: GitHubIssue) => void;
}

export const Column: React.FC<ColumnProps> = ({
  column,
  isDropTarget,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragEnter,
  onDragLeave,
  onDrop,
  onOpenIssue,
}) => {
  return (
    <div
      className={`kanban-column${isDropTarget ? ' column-drag-over' : ''}`}
      onDragOver={(e) => onDragOver(e, column.id)}
      onDragEnter={(e) => onDragEnter(e, column.id)}
      onDragLeave={(e) => onDragLeave(e, column.id)}
      onDrop={(e) => onDrop(e, column.title)}
      role="region"
      aria-label={`${column.title} column, ${column.issues.length} issues`}
    >
      <div className="column-header">
        <h3 className="column-title">{column.title}</h3>
        <span className="column-count" aria-label={`${column.issues.length} issues`}>
          {column.issues.length}
        </span>
      </div>
      <div className="column-body">
        {column.issues.length === 0 && (
          <div className="column-empty">
            {isDropTarget ? 'Drop here' : 'No issues'}
          </div>
        )}
        {column.issues.map((issue) => (
          <Card
            key={issue.id}
            issue={issue}
            columnTitle={column.title}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onOpen={onOpenIssue}
          />
        ))}
        {isDropTarget && column.issues.length > 0 && (
          <div className="column-drop-placeholder" />
        )}
      </div>
    </div>
  );
};
