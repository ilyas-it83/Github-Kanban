# Project Context

- **Owner:** Developer
- **Project:** Github-Kanban — A GitHub-powered Kanban board VS Code extension with rich drag-and-drop UI for managing issues, assigning to Copilot for AI development
- **Stack:** TypeScript, VS Code Extension API, Webview (React), GitHub API (Octokit), CSS/Kanban UI
- **Created:** 2026-04-27

## Learnings

<!-- Append new learnings below. Each entry is something lasting about the project. -->

- **Architecture**: Extension host uses a layered architecture: auth → api client (with cache/retry) → state store → protocol handler → webview provider → extension entry point
- **Message protocol**: All webview↔extension messages are typed in `src/shared/types.ts`. The protocol handler in `src/extension/messages/protocol.ts` uses a handler map pattern for exhaustive handling.
- **Column mapping**: Issues are organized into columns via GitHub labels. The `labelMapping` config maps label names → column titles. Moving an issue = remove old label + add new label.
- **Caching strategy**: Two-layer cache — `ApiCache` (60s TTL) in `GitHubApiClient` for raw API responses, and `StateStore` caches organized columns. Both invalidated on mutations.
- **Retry/rate-limit**: `withRetry()` helper does exponential backoff with special handling for 403/429 (rate limit), respecting Retry-After headers.
- **@copilot assignment**: Normalizes "@copilot" → "copilot" username for GitHub API assignment. This triggers Copilot Coding Agent.
- **Auth**: Uses VS Code's built-in GitHub auth provider. Token cached in memory, cleared on session change events.
- **Key files**: `src/extension/github/api.ts` (GitHubApiClient class), `src/extension/state/store.ts` (StateStore), `src/extension/messages/protocol.ts` (createMessageHandler), `src/extension/kanbanViewProvider.ts` (WebviewViewProvider), `src/extension/extension.ts` (entry point)

## Team Coordination (2026-04-27)

**Full Build Completed:** Backend architecture fully implemented. Ortchestration log: `2026-04-27T16:17:40Z-neo.md`.

**Key Interdependencies:**
- Message protocol enforces exhaustive handler map — Trinity cannot send messages without a handler in protocol dispatcher
- Tank's tests will cover all API client error paths (401, 403, 429, timeout); StateStore cache invalidation must be validated
- Morpheus's scaffold provides baseline structure; all actual logic built on top

**Decision Tracked:** "Backend Architecture Pattern" (`.squad/decisions/decisions.md`) describes layered approach with auth → api → state → protocol → view

**Test Coverage Required:** Neo's GitHub API client must achieve 85%+ coverage per Tank's test strategy. All edge cases for retry/rate-limit/timeout must be exercised.

**Next Phase:** Tank implements comprehensive API client tests. Future GitHub API calls must follow handler map pattern or cause compile error.

### Issue Execution Modes (executeIssue)
- The `HandlerMap` type enforces exhaustive handlers — adding a new message type to `WebviewToExtensionMessage` requires a corresponding handler in `protocol.ts` or TypeScript will error.
- The `createComment` API method follows the same `withRetry` + Octokit pattern as other methods in `api.ts`.
- The Copilot Chat command `workbench.action.chat.open` accepts a `{ query }` option to pre-fill text; fallback to `workbench.panel.chat.view.copilot.focus` for older VS Code.
- `gh issue develop --checkout` is the preferred CLI command to create a linked branch and check it out.
