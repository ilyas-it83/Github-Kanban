# GitHub Kanban

A VS Code extension that displays your GitHub issues as a Kanban board — drag-and-drop issue management without leaving the editor.

## Features

- Kanban board view of GitHub issues in the VS Code sidebar
- Drag-and-drop issues across columns (Todo, In Progress, In Review, Done)
- Assign issues to users or `@copilot` for AI-powered development
- Filter by label, assignee, or milestone
- Respects your VS Code theme (dark/light)

## Development

```bash
# Install dependencies
npm install

# Build extension + webview
npm run build

# Watch mode (rebuilds on changes)
npm run watch

# Lint
npm run lint

# Package for distribution
npm run package
```

## Architecture

- **Extension Host** (`src/extension/`): VS Code extension logic, GitHub API, state management
- **Webview** (`src/webview/`): React UI rendered in a VS Code webview panel
- **Shared** (`src/shared/`): Typed message protocol shared by both sides
- **Communication**: All host↔webview communication goes through a typed message protocol (`postMessage`)

## Configuration

| Setting | Description | Default |
|---------|-------------|---------|
| `github-kanban.repository` | GitHub repo (owner/repo) | `""` |
| `github-kanban.defaultColumns` | Column names | `["Todo", "In Progress", "In Review", "Done"]` |
| `github-kanban.labelMapping` | Label→Column mapping | `{ "todo": "Todo", ... }` |
