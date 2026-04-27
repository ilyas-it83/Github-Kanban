import { useState, useCallback, useRef } from 'react';
import { DragContext } from '../types';

interface DragDropHandlers {
  dragContext: DragContext | null;
  isDragging: boolean;
  dragOverColumn: string | null;
  handleDragStart: (e: React.DragEvent, issueNumber: number, sourceColumn: string) => void;
  handleDragEnd: (e: React.DragEvent) => void;
  handleDragOver: (e: React.DragEvent, columnId: string) => void;
  handleDragEnter: (e: React.DragEvent, columnId: string) => void;
  handleDragLeave: (e: React.DragEvent, columnId: string) => void;
  handleDrop: (e: React.DragEvent, targetColumn: string) => void;
}

export function useDragDrop(
  onDrop: (issueNumber: number, fromColumn: string, toColumn: string) => void
): DragDropHandlers {
  const [dragContext, setDragContext] = useState<DragContext | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const dragCounterRef = useRef<Map<string, number>>(new Map());

  const handleDragStart = useCallback((e: React.DragEvent, issueNumber: number, sourceColumn: string) => {
    setDragContext({ issueNumber, sourceColumn });
    // Use custom MIME type for internal board drag; text/plain is set by Card for external targets
    e.dataTransfer.setData('application/x-kanban-issue', String(issueNumber));

    // Style the drag ghost
    const target = e.currentTarget as HTMLElement;
    target.classList.add('card-dragging');
  }, []);

  const handleDragEnd = useCallback((e: React.DragEvent) => {
    const target = e.currentTarget as HTMLElement;
    target.classList.remove('card-dragging');
    setDragContext(null);
    setDragOverColumn(null);
    dragCounterRef.current.clear();
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, columnId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent, columnId: string) => {
    e.preventDefault();
    const count = (dragCounterRef.current.get(columnId) || 0) + 1;
    dragCounterRef.current.set(columnId, count);
    if (count === 1) {
      setDragOverColumn(columnId);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent, columnId: string) => {
    const count = (dragCounterRef.current.get(columnId) || 0) - 1;
    dragCounterRef.current.set(columnId, count);
    if (count <= 0) {
      dragCounterRef.current.set(columnId, 0);
      setDragOverColumn((current) => current === columnId ? null : current);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, targetColumn: string) => {
    e.preventDefault();
    dragCounterRef.current.clear();
    setDragOverColumn(null);

    if (dragContext && dragContext.sourceColumn !== targetColumn) {
      onDrop(dragContext.issueNumber, dragContext.sourceColumn, targetColumn);
    }
    setDragContext(null);
  }, [dragContext, onDrop]);

  return {
    dragContext,
    isDragging: dragContext !== null,
    dragOverColumn,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragEnter,
    handleDragLeave,
    handleDrop,
  };
}
