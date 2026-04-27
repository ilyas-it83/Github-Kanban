# Project Context

- **Owner:** Developer
- **Project:** Github-Kanban — A GitHub-powered Kanban board VS Code extension with rich drag-and-drop UI for managing issues, assigning to Copilot for AI development
- **Stack:** TypeScript, VS Code Extension API, Webview (React), GitHub API (Octokit), CSS/Kanban UI
- **Created:** 2026-04-27

## Learnings

<!-- Append new learnings below. Each entry is something lasting about the project. -->

- **Architecture**: Extension host (Node/CommonJS) ↔ typed postMessage protocol ↔ Webview (React/IIFE). Two esbuild entry points.
- **Message boundary**: All host↔webview comms go through `src/shared/types.ts` discriminated union types. This is the contract — never bypass it.
- **Column mapping**: Issues are placed into Kanban columns via GitHub label → column name mapping (`github-kanban.labelMapping` config).
- **Auth**: Uses VS Code's built-in GitHub auth provider (no token management needed).
- **Build**: `esbuild.mjs` produces `dist/extension.js` (CJS/Node) and `dist/webview.js` (IIFE/browser) + CSS.
- **Key paths**: `src/extension/kanbanViewProvider.ts` (the WebviewViewProvider), `src/shared/types.ts` (protocol), `src/webview/components/Board.tsx` (main UI).
- **CSP**: Webview uses nonce-based script loading and strict Content-Security-Policy.
- **State**: `StateStore` in extension organizes issues into columns; webview uses `useBoard` hook for optimistic updates.

## Team Coordination (2026-04-27)

**Full Build Completed:** All four agents (Morpheus, Tank, Trinity, Neo) have completed initial deliverables. Team decisions captured in `.squad/decisions/decisions.md`.

**Key Interdependencies:**
- Neo's protocol handler routes all messages; Trinity's components send typed messages via `useVSCodeAPI`
- Tank's test strategy requires Jest config and mock utilities from this scaffold
- Both esbuild entry points (extension.js + webview.js) successfully compile; CSP headers configured for webview

**Message Protocol Boundary:** Strict type safety enforced at compile time. Trinity's components cannot compile if a new message type is added to `src/shared/types.ts` without a corresponding handler in Neo's protocol dispatcher.

**Next Phase:** Tank begins test implementation (Week 1-2: extension host tests). All future features must have tests before merging.
