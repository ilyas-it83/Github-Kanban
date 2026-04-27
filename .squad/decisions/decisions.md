# Team Decisions — Github-Kanban

Approved and active decisions for the GitHub Kanban VS Code extension project.

## Architecture

### Message Protocol Boundary (Morpheus)

**Decision:** All communication between the extension host and webview MUST go through the typed discriminated union in `src/shared/types.ts`. No direct function calls, no untyped postMessage payloads.

**Rationale:** The webview runs in a sandboxed iframe. The only bridge is `postMessage`. By making the protocol a single TypeScript file imported by both sides, we get compile-time guarantees that messages are handled correctly. Adding a new message type forces you to handle it on both sides.

**Pattern:**
- Webview sends `WebviewToExtensionMessage` (request)
- Extension sends `ExtensionToWebviewMessage` (response/event)
- Every message has a `type` discriminator

**Consequence:** If you need new functionality crossing the boundary, add it to `src/shared/types.ts` first. The types drive the implementation, not the other way around.

**Date:** 2026-04-27  
**Status:** Implemented  
**Supersedes:** None

---

### Backend Architecture Pattern (Neo)

**Author:** Neo  
**Date:** 2026-04-27  
**Status:** Implemented

#### Context

The extension host backend needed a clean separation of concerns for GitHub API calls, state management, message routing, and VS Code integration.

#### Decision

Adopted a layered architecture:

1. **Auth layer** (`github/auth.ts`) — Token management with VS Code's built-in GitHub auth provider
2. **API client** (`github/api.ts`) — `GitHubApiClient` class with built-in caching (60s TTL), retry with exponential backoff, and rate limit handling
3. **State store** (`state/store.ts`) — `StateStore` manages board columns, label→column mapping, filtering, and coordinates API calls for mutations like `moveIssue()`
4. **Protocol handler** (`messages/protocol.ts`) — `createMessageHandler()` returns a typed dispatch function using a handler map pattern for exhaustive message type coverage
5. **View provider** (`kanbanViewProvider.ts`) — Thin shell that wires webview lifecycle to protocol handler

#### Key Patterns

- **Handler map** over switch/case for message routing — lets TypeScript enforce exhaustiveness
- **Cache invalidation on mutation** — any write (move, assign, label change) invalidates related cache entries
- **Optimistic local updates** — `moveIssue` updates local state immediately while the API call is in flight
- **Legacy function exports** — backward-compatible free functions (`fetchIssues`, `assignIssue`, etc.) delegate to a default client instance

#### Consequences

- Adding new message types requires adding a handler in the map — compile error if missing
- Cache TTL is hardcoded at 60s — may need to be configurable later
- The `@copilot` assignment normalizes to "copilot" username — relies on GitHub's bot user convention

---

## Testing

### Comprehensive Test Strategy for Github-Kanban (Tank)

**Date:** 2026-04-27  
**Author:** Tank (Tester)  
**Status:** Approved  
**Affects:** All team members (implementation will follow test plan)

#### Summary

Established comprehensive test plan with:
- Jest + React Testing Library for all tests
- 80%+ coverage target (unit + integration combined)
- Message protocol boundary tested end-to-end (never mocked)
- MSW for realistic GitHub API mocking
- Separate suites for unit/webview/integration/edge-cases

#### Rationale

The Github-Kanban extension has two critical seams that must be tested rigorously:

1. **Message Protocol Boundary (Extension Host ↔ Webview):** This is where communication flows. We never mock the protocol itself — test it end-to-end to catch serialization bugs, missed message types, and state sync issues.

2. **Drag-and-Drop State Transitions:** Drag-and-drop is where bugs hide (optimistic UI, race conditions, conflict resolution, offline queuing). Requires dedicated unit tests for handlers + integration tests for full flow.

#### Key Decisions

##### 1. Framework: Jest + React Testing Library (Not Mocha + Enzyme)
- Jest: Native TS support, excellent Node.js testing, built-in coverage
- React Testing Library: Tests behavior (queries, clicks), not implementation details (state, refs)
- MSW: Intercepts real HTTP calls; easier than mocking Octokit directly

##### 2. Message Protocol: Tested End-to-End (Not Mocked)
- Mock VS Code API, GitHub API — but never mock the message protocol itself
- Each message type has integration test proving it can round-trip: host → webview → reply
- Catches serialization bugs, missed types, state corruption

##### 3. Coverage Target: 80%+ (Unit + Integration)
- 85%+ for extension host (core logic)
- 80%+ for webview (React is harder to test; integration compensates)
- 100% for edge cases (all 18 edge cases must have tests)

##### 4. Edge Cases First (Not Happy Paths First)
- Tank's philosophy: "If it isn't tested, it doesn't work. Period."
- Happy paths are easy; edge cases hide bugs
- All 18 edge cases listed in test plan must have specific test scenarios

##### 5. CI on Multiple OS + Node Versions
- Tests run on ubuntu-latest, macos-latest, windows-latest
- Node 18.x and 20.x
- Catches platform-specific bugs early

#### Implementation Impact

**For Morpheus (Scaffolding):**
- Create Jest config with preset `@vscode/test-electron`
- Set up mock files in `src/__mocks__/` (vscode.ts, vscode-webview.ts)
- Install dependencies: jest, @types/jest, @testing-library/react, @testing-library/jest-dom, @testing-library/user-event, msw

**For Neo (API Implementation):**
- GitHub API client must pass all tests in `src/__tests__/extension/github-api-client.test.ts`
- Error handling for 401, 403, 429, network timeout required
- Rate limit extraction from headers required

**For Trinity (UI Implementation):**
- Webview components must be testable (avoid complex refs, keep state simple)
- Drag-and-drop handlers must send correct message payloads
- CSS variables for theme integration required

**For All:**
- Do NOT skip edge cases
- If a test fails, DO NOT delete the test — fix the code
- Every new feature must have tests before merging

#### Risks Mitigated

1. **Silent State Corruption:** Message protocol tests catch serialization bugs
2. **Drag-and-Drop Regressions:** Dedicated drag tests prevent flaky state transitions
3. **Rate Limit Crashes:** GitHub API tests cover 429 handling
4. **Auth Expiry Hangs:** Auth flow tests prevent infinite loops
5. **Network Edge Cases:** Offline recovery tests ensure board works partially offline

---

## UI/UX

### HTML5 Drag-and-Drop (no library) (Trinity)

**Author:** Trinity  
**Date:** 2026-04-27  
**Status:** Implemented

#### Context

Needed drag-and-drop for moving issue cards between Kanban columns.

#### Decision

Use native HTML5 Drag and Drop API instead of a library (react-dnd, dnd-kit, etc.).

#### Rationale

- Zero bundle size overhead — webview must stay lightweight
- Our DnD needs are simple: cards move between columns, no reordering within columns
- Full control over visual feedback (drag ghost, drop placeholder)
- Avoids additional dependencies that could conflict with VS Code webview constraints

#### Trade-offs

- Must manually handle dragenter/dragleave counter to avoid flicker on nested elements
- Less smooth on touch devices (acceptable for VS Code desktop)
- No built-in reorder-within-column (can add later if needed)

---

**Document Generated:** 2026-04-27T16:17:40Z  
**Next Review:** When new decisions are required
