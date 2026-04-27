# Project Context

- **Owner:** Developer
- **Project:** Github-Kanban — A GitHub-powered Kanban board VS Code extension with rich drag-and-drop UI for managing issues, assigning to Copilot for AI development
- **Stack:** TypeScript, VS Code Extension API, Webview (React), GitHub API (Octokit), CSS/Kanban UI
- **Created:** 2026-04-27

## Learnings

<!-- Append new learnings below. Each entry is something lasting about the project. -->

- **Architecture**: Webview uses hooks pattern — `useVSCodeAPI` (singleton + message subscription), `useBoard` (state + optimistic updates), `useDragDrop` (HTML5 drag events with ref-counted enter/leave).
- **Drag-and-drop**: Uses native HTML5 DnD API with `dragCounter` ref pattern to avoid flickering on nested elements. Drop target state tracked centrally in `useDragDrop`, not per-column DOM manipulation.
- **Optimistic UI**: `moveIssue` updates state immediately, then sends message. On failure response, requests full refresh from extension.
- **Theme integration**: All colors use VS Code CSS variables via `theme.css` custom properties. Fallbacks provided for variables that may be undefined in some themes.
- **Accessibility**: Cards are keyboard-navigable (`tabIndex=0`, Enter/Space to open), dialog uses `aria-modal`, columns have `role="region"`, Escape closes detail overlay.
- **@copilot**: Featured prominently — 🤖 badge on cards, top-positioned in AssignMenu, dedicated "Assign to @copilot" button in CardDetail.
- **Key file paths**: Components in `src/webview/components/`, hooks in `src/webview/hooks/`, styles in `src/webview/styles/`, shared types in `src/shared/types.ts`, webview-local types in `src/webview/types/index.ts`.
- **Label contrast**: `contrastColor()` utility determines white/dark text based on label background luminance.

## Team Coordination (2026-04-27)

**Full Build Completed:** All 6 React components + 3 hooks + 4 stylesheets implemented. Orchestration log: `2026-04-27T16:17:40Z-trinity.md`.

**Key Interdependencies:**
- Message protocol types fully defined in `src/shared/types.ts`; all component messages routed via `useVSCodeAPI` hook
- Neo's protocol handler dispatches message responses; optimistic UI must handle both success and failure responses
- Tank's test strategy requires components to be testable; integration tests validate drag→message→response flow
- Morpheus's scaffold provides esbuild configuration for IIFE compilation + CSP headers

**Decision Tracked:** "HTML5 Drag-and-Drop (no library)" (`.squad/decisions/decisions.md`) explains why native API was chosen over react-dnd, dnd-kit.

**Test Coverage Required:** Components must achieve 80%+ coverage. Integration tests must verify:
- Drag→moveIssue message round-trip with optimistic UI
- Assign→assignIssue message and response handling
- Escape closes detail modal, keyboard navigation works
- Theme variables fallback gracefully

**Next Phase:** Tank implements integration tests validating component behavior. All new components must have tests before merging.

### Execute Mode UI — CardDetail Popup (2025-01-27)
- Replaced single "Assign to @copilot" button with 3 execution mode action cards (Copilot Chat, GitHub CLI, GitHub Cloud)
- Added `executeIssue` message types to `types.ts` (coordinated with Neo who edits same file — both add as last union entries)
- Added `onExecute` prop to CardDetail, `executeIssue` to useBoard hook, wired through Board
- Styled execution buttons as full-width card-like rows in card.css with VS Code theme vars
- Brief "Launching…" feedback state on click, auto-clears after 1.5s
- Kept "Open in GitHub ↗" as a standalone bottom action
