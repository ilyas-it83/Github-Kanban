import React, { useCallback } from 'react';
import { FilterCriteria } from '../../shared/types';

interface FilterBarProps {
  filters: FilterCriteria;
  onFilterChange: (filters: FilterCriteria) => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({ filters, onFilterChange }) => {
  const hasActiveFilters = !!(filters.search || filters.label || filters.assignee || filters.milestone);

  const handleClear = useCallback(() => {
    onFilterChange({});
  }, [onFilterChange]);

  return (
    <div className="filter-bar" role="toolbar" aria-label="Filter issues">
      <input
        type="search"
        className="filter-search"
        placeholder="Search issues…"
        value={filters.search || ''}
        onChange={(e) => onFilterChange({ ...filters, search: e.target.value })}
        aria-label="Search issues by title"
      />
      <input
        type="text"
        className="filter-input"
        placeholder="Label"
        value={filters.label || ''}
        onChange={(e) => onFilterChange({ ...filters, label: e.target.value })}
        aria-label="Filter by label"
      />
      <input
        type="text"
        className="filter-input"
        placeholder="Assignee"
        value={filters.assignee || ''}
        onChange={(e) => onFilterChange({ ...filters, assignee: e.target.value })}
        aria-label="Filter by assignee"
      />
      <input
        type="text"
        className="filter-input"
        placeholder="Milestone"
        value={filters.milestone || ''}
        onChange={(e) => onFilterChange({ ...filters, milestone: e.target.value })}
        aria-label="Filter by milestone"
      />
      {hasActiveFilters && (
        <button
          className="filter-clear-btn"
          onClick={handleClear}
          aria-label="Clear all filters"
          title="Clear filters"
        >
          ✕
        </button>
      )}
    </div>
  );
};
