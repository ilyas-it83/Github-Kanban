import React from 'react';
import { Board } from './components/Board';
import './styles/index.css';

export const App: React.FC = () => {
  return (
    <div className="app" role="application" aria-label="GitHub Kanban Board">
      <Board />
    </div>
  );
};
