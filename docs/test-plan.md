# Github-Kanban: Comprehensive Test Plan

**Status:** v1.0 — Pre-scaffolding test strategy  
**Author:** Tank (Tester)  
**Date:** 2026-04-27  
**Baseline Coverage Target:** 80%+ (unit + integration)

---

## 1. Test Infrastructure Recommendations

### 1.1 Framework Selection

**Extension Host Tests: Jest**
- **Why:** Native TypeScript support, excellent for Node.js modules (message handlers, API clients)
- **Config:** `jest.config.js` with preset `@vscode/test-electron` for VS Code API mocking
- **Dependencies:** `jest`, `@types/jest`, `@vscode/test-electron`
- **Command:** `npm run test:extension`

**Webview Component Tests: Jest + React Testing Library**
- **Why:** Testing behavior (queries, interactions) not implementation
- **Config:** Same Jest config with `testEnvironment: 'jsdom'` for webview tests
- **Dependencies:** `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`
- **Command:** `npm run test:webview`

**Integration Tests: Jest**
- **Why:** Same runtime; hooks into message protocol and API layers
- **Location:** `src/__tests__/integration/` — separate from unit tests
- **Command:** `npm run test:integration`

### 1.2 Mock Strategy

#### VS Code API Mocking
```typescript
// Mock location: src/__mocks__/vscode.ts
jest.mock('vscode', () => ({
  window: {
    showErrorMessage: jest.fn(),
    showInputBox: jest.fn(),
    createWebviewViewProvider: jest.fn(),
  },
  commands: {
    registerCommand: jest.fn(),
  },
  env: {
    clipboard: {
      writeText: jest.fn(),
    },
  },
  ViewColumn: { Beside: 2 },
  Uri: { file: jest.fn((path: string) => ({ fsPath: path })) },
  // ... extend as needed
}));
```

#### GitHub API Mocking (MSW - Mock Service Worker)
- **Why:** Intercepts real HTTP calls; easier than mocking Octokit directly
- **Setup:** Create handler fixtures in `src/__fixtures__/github-api.ts`
- **Benefits:** Realistic network simulation, easy error injection
- **Example handlers:**
  - `GET /repos/{owner}/{repo}/issues` → paginated response
  - `PATCH /repos/{owner}/{repo}/issues/{number}` → update response
  - Rate limit headers on all responses

#### Webview Message Protocol Mocking
```typescript
// Mock location: src/__mocks__/vscode-webview.ts
const mockPostMessage = jest.fn();
const mockAcquireVsCodeApi = jest.fn(() => ({
  postMessage: mockPostMessage,
  setState: jest.fn(),
  getState: jest.fn(),
}));
```

### 1.3 Message Protocol Boundary Testing

**Critical Point:** The message protocol is the seam between extension host and webview. All communication flows through typed messages.

**Testing Strategy:**
- **Schema Validation:** Create `src/types/messages.ts` with discriminated unions for all message types
- **Roundtrip Tests:** Send message from host → webview → reply to host; verify payload integrity
- **Timeout Handling:** Test when webview doesn't respond within X milliseconds
- **Malformed Messages:** Test graceful rejection of invalid payloads
- **Example test file:** `src/__tests__/integration/message-protocol.test.ts`

```typescript
// Pseudocode example
test('sends BoardInitialized message with correct columns schema', () => {
  const host = createHostMock();
  const webview = createWebviewMock();
  
  host.sendMessage({ type: 'BoardInitialized', columns: [...] });
  expect(webview.onMessage).toHaveBeenCalledWith({
    type: 'BoardInitialized',
    columns: expect.arrayContaining([...]),
  });
});
```

### 1.4 Test Utilities

Create `src/__tests__/helpers/` with:
- `createMockExtensionContext()` — full VS Code extension context
- `createMockWebviewPanel()` — webview state and postMessage mock
- `createGitHubApiHandlers()` — MSW handlers for common GitHub scenarios
- `waitForMessage(type)` — async helper to wait for specific message types
- `createMockIssue()` — fixture factory for GitHub issues

---

## 2. Test Categories & Specific Test Cases

### 2.1 Extension Host Unit Tests

**File Location:** `src/__tests__/extension/`

#### A. GitHub API Client Tests
**File:** `src/__tests__/extension/github-api-client.test.ts`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `authenticateWithToken` | Validates token format and stores securely | High |
| `fetchIssuesForRepo` | Returns paginated issues with correct shape | High |
| `fetchIssuesForRepo_handlesPagination` | Follows `Link` header, merges results | High |
| `fetchIssuesForRepo_emptyRepo` | Returns empty array when no issues | Medium |
| `updateIssueStatus` | PATCH to correct endpoint with new state | High |
| `updateIssueStatus_failsWithoutAuth` | Throws when no token | High |
| `assignIssueToUser` | Calls assignee endpoint, handles @copilot | High |
| `assignIssueToUser_invalidUser` | Rejects unknown GitHub username | Medium |
| `handleRateLimit_429Response` | Extracts retry-after, queues request | High |
| `handleRateLimit_waitsBeforeRetry` | Waits full retry-after duration | High |
| `handleNetworkError_timeout` | Fails gracefully on 5s timeout | Medium |
| `handleNetworkError_noInternet` | Distinguishes network vs API errors | Medium |
| `handleAuthError_401` | Triggers re-auth flow | High |
| `handleAuthError_403Forbidden` | Suggests repo permissions issue | Medium |
| `handleApiError_invalidResponse` | Logs malformed response, throws | Medium |

#### B. Message Protocol Handler Tests
**File:** `src/__tests__/extension/message-handlers.test.ts`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `handles_RequestBoard` | Returns board state with columns & issues | High |
| `handles_MoveIssue` | Updates column, sends BoardUpdated | High |
| `handles_MoveIssue_invalidColumn` | Rejects unknown column, no state change | High |
| `handles_AssignIssue` | Updates assignee, syncs with GitHub | High |
| `handles_AssignIssue_copilot` | Recognizes @copilot as special assignee | High |
| `handles_FilterIssues` | Applies label/assignee/milestone filters | High |
| `handles_UnknownMessage` | Logs error, doesn't crash | Medium |
| `handles_MalformedPayload` | Schema validation catches errors | High |
| `handles_timeout_noResponse` | Logs warning if webview never replies | Medium |

#### C. State Management Tests
**File:** `src/__tests__/extension/state-manager.test.ts`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `initializeBoard_fromConfig` | Loads columns from settings or defaults | High |
| `cacheIssues` | Stores fetched issues in memory | High |
| `cacheIssues_expiration` | Invalidates cache after 5 minutes | Medium |
| `applyFilters` | Filters issues by multiple criteria | High |
| `applyFilters_empty` | Returns empty when no matches | Medium |
| `updateIssueInCache` | Updates local cache, marks dirty | Medium |
| `persistColumnConfig` | Saves custom column order to settings | Medium |

#### D. Extension Lifecycle Tests
**File:** `src/__tests__/extension/activation.test.ts`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `activate` | Registers all commands, webview provider | High |
| `activate_createsWebviewPanel` | Initializes with default columns | High |
| `activate_registersRefreshCommand` | Refresh command refetches issues | Medium |
| `activate_registersAssignCommand` | Assign command opens assignee menu | Medium |
| `deactivate` | Cleans up listeners, closes webview | Medium |

---

### 2.2 Webview Component Tests

**File Location:** `src/__tests__/webview/`

#### A. Board Rendering Tests
**File:** `src/__tests__/webview/Board.test.tsx`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `renders_allColumns` | Board displays all columns from config | High |
| `renders_columnHeader_withIssueCount` | Header shows "Todo (5)" format | High |
| `renders_issueCards_inCorrectColumns` | Cards appear in their status column | High |
| `renders_emptyState` | Shows "No issues" when board empty | Medium |
| `renders_largeBoard_500Issues` | Performance check: renders without lag | Medium |

#### B. Card Component Tests
**File:** `src/__tests__/webview/IssueCard.test.tsx`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `renders_title` | Issue title displays fully (truncate if >80 chars) | High |
| `renders_labels` | All labels show with colors | High |
| `renders_assignees` | Avatar badges for assignees | High |
| `renders_bodyPreview_truncated` | First 120 chars of body + "..." | High |
| `renders_copilotBadge` | Shows "@copilot" badge if assigned | High |
| `renders_bodyPreview_empty` | Empty string if no body | Medium |
| `renders_assignee_unknown` | Graceful fallback if avatar URL 404s | Medium |

#### C. Drag-and-Drop Tests
**File:** `src/__tests__/webview/DragDrop.test.tsx`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `dragStart_capturesIssueId` | dataTransfer stores issue ID | High |
| `dragOver_column_acceptsDropping` | Column highlights on dragover | High |
| `drop_movesCard_sendsMessage` | Sends MoveIssue message to host | High |
| `drop_toSameColumn_noOp` | Dropping in same column ignores | High |
| `drop_sendsCorrectPayload` | Message includes { issueId, fromColumn, toColumn } | High |
| `drop_optimisticUI_cardMovesImmediately` | Card appears in new column before server response | High |
| `drop_cardReturnsOnError` | If API fails, card animates back | High |

#### D. Filter Bar Tests
**File:** `src/__tests__/webview/FilterBar.test.tsx`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `renders_labelFilter_dropdown` | Shows all unique labels | High |
| `filterByLabel_updates_display` | Board re-renders with filtered issues | High |
| `filterByAssignee_includesCopilot` | @copilot appears in assignee list | High |
| `filterByMilestone_works` | Filters on milestone selection | Medium |
| `clearFilters_showsAllIssues` | Reset button clears all filters | High |
| `multipleFilters_AND_logic` | Filters combine with AND (not OR) | High |

#### E. Assign Menu Tests
**File:** `src/__tests__/webview/AssignMenu.test.tsx`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `renders_userList` | Shows all repo collaborators + @copilot | High |
| `renders_copilotOption_first` | @copilot at top of list | High |
| `selectUser_sendsAssignMessage` | Click user → AssignIssue message | High |
| `selectCopilot_sendsAssignMessage` | Click @copilot → AssignIssue with copilot | High |
| `highlightsCurrentAssignees` | Checkmarks on already-assigned | Medium |

#### F. Theme Integration Tests
**File:** `src/__tests__/webview/Theme.test.tsx`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `appliesVsCodeCssVariables` | Reads `--vscode-editor-background` | High |
| `darkMode_appliesDarkColors` | Dark theme colors in dark mode | High |
| `lightMode_appliesLightColors` | Light theme colors in light mode | High |
| `themeChange_updatesLive` | Theme switch updates without remount | Medium |
| `cssVariablesNotAvailable_fallback` | Fallback colors if variables undefined | Medium |

---

### 2.3 Integration Tests

**File Location:** `src/__tests__/integration/`

#### A. End-to-End Activation Flow
**File:** `src/__tests__/integration/extension-activation.test.ts`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `extensionActivates_webviewInitializes` | activate() → webview loads → receives BoardInitialized | High |
| `extensionActivates_fetches_initialIssues` | GitHub API called on first load | High |
| `webviewReceives_BoardInitialized_correctShape` | Message payload matches schema | High |
| `webviewInitialRender_matchesBoardState` | Webview renders columns from received message | High |

#### B. Card Movement Full Flow
**File:** `src/__tests__/integration/drag-and-drop-flow.test.ts`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `drag_issue_In Progress_to_Done` | Card → message → API → board updates | High |
| `drag_optimisticUI_then_serverConfirms` | UI moves immediately, server confirms | High |
| `drag_apiReturnsError_cardReturns` | 400/500 error → card animates back to original | High |
| `drag_raceCondition_rapidSuccessiveMoves` | Queue moves, handle in order | High |
| `drag_issueUpdatedByOtherUser` | Another user's change detected, conflict resolved | Medium |
| `drag_offlineNetwork_queuesMove` | No network → queue move → auto-retry on reconnect | High |

#### C. Assign to Copilot Full Flow
**File:** `src/__tests__/integration/assign-copilot-flow.test.ts`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `assign_issue_to_copilot` | Click assign → message → API call → GitHub updated | High |
| `assign_updates_cardUI_immediately` | Card shows @copilot badge before API confirms | High |
| `assign_apiFails_cardRevertsTooltip` | 400/403 → card shows error, reverts | Medium |
| `assign_invalidRepo_403Error` | Repo has no copilot permissions → clear error message | Medium |

#### D. Authentication & Error Recovery
**File:** `src/__tests__/integration/auth-flow.test.ts`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `tokenExpires_401Response_triggersReauth` | 401 → "Authenticate" dialog appears | High |
| `reauth_userInputsNewToken_retries` | User enters token → previous request auto-retried | High |
| `reauth_userCancels_showsError` | User closes dialog → graceful error state | Medium |
| `reauth_invalidToken_asksAgain` | Invalid token → re-prompt, no infinite loop | Medium |

#### E. Offline & Network Error Recovery
**File:** `src/__tests__/integration/offline-recovery.test.ts`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `networkOffline_move_queued` | No network → move queued in localStorage | High |
| `networkRestores_queuedMoves_execute` | Network returns → moves replay in order | High |
| `networkOffline_showsOfflineIndicator` | UI shows "offline" state | High |
| `longOffline_cache_serves_staleData` | Can view board offline with cached data | Medium |

#### F. Real GitHub API Integration (with MSW mocking)
**File:** `src/__tests__/integration/github-api-realistic.test.ts`

| Test Case | What It Tests | Priority |
|-----------|---------------|----------|
| `fetchIssues_realistic_response` | Handles real GitHub API response shape | High |
| `pagination_multiplePages` | Correctly fetches and merges paginated issues | High |
| `rateLimit_x-ratelimit_headers` | Extracts and respects rate limit info | High |
| `updateIssue_statusChange_realistic` | PATCH body matches GitHub API spec | High |
| `assignIssue_multipleAssignees` | Handles existing + new assignee correctly | High |

---

### 2.4 Edge Cases (CRITICAL — Where Bugs Hide)

**File Location:** `src/__tests__/edge-cases/`

| Test Case | Scenario | Expected Behavior | Priority |
|-----------|----------|-------------------|----------|
| `drag_toSameColumn` | Drag card from Todo to Todo | No-op, no message sent | High |
| `drag_rapidSuccessive_5Moves_1second` | User drags card 5 times in 1 second | All moves queued, executed in order, no lost moves | High |
| `networkOffline_during_move` | Network fails mid-drag | Card returns to original column, move queued | High |
| `issueUpdated_external_during_drag` | Another user updates issue while dragging | Merge conflict handled gracefully | Medium |
| `veryLong_title_200chars` | Issue title is 200+ characters | Truncated at 80 chars + "...", no UI break | Medium |
| `veryMany_labels_20labels` | Issue has 20 labels | All rendered, no overflow, scrollable if needed | Medium |
| `emptyBoard_noIssues` | Repository has zero issues | Board shows "No issues" state, not error | Medium |
| `hugeBoard_1000Issues` | Repo has 1000+ issues | Paginated, renders first 100, lazy-load on scroll | High |
| `noPermission_repo_403` | User lacks read access to repo | Clear error: "You don't have permission to access this repository" | High |
| `rateLimited_429_retry` | GitHub returns 429 Too Many Requests | Waits for retry-after, then retries automatically | High |
| `webhook_externalUpdate_conflicting` | Issue changed by webhook during local edit | Stale data detection + refresh prompt | Medium |
| `messageTimeout_no_webview_response` | Host sends message, webview never replies | Logs timeout after 5s, doesn't hang | Medium |
| `malformedJSON_webviewCrash` | Webview sends invalid JSON | Host logs error, doesn't crash | Medium |
| `cssVariables_notAvailable` | VS Code doesn't expose theme CSS vars | Fallback colors applied, no visual break | Medium |
| `columnConfig_invalidJSON_settings` | User corrupts column config in settings.json | Fallback to defaults, no crash | Medium |
| `copilot_notInRepoCollaborators` | @copilot not in assignee list | Still assignable (special case), shown in "Other" section | Medium |

---

## 3. Coverage Targets

### By Category

| Category | Target | Rationale |
|----------|--------|-----------|
| Extension Host Core (API client, handlers, state) | 85%+ | Message protocol boundary is critical; must cover error paths |
| Webview Components (Board, Card, Filters) | 80%+ | User-facing, but React components are harder to test; integration tests compensate |
| Integration Tests | 70%+ | Happy path + error flows; some scenarios hard to simulate (network flakes) |
| Edge Cases | 100% | All edge cases listed above must have at least one test |
| **Overall (Unit + Integration)** | **80%+** | Ship when 80% reached; iterate to 85%+ post-launch |

### Coverage Report Locations
- `coverage/extension/` — Extension host coverage
- `coverage/webview/` — React component coverage
- `coverage/integration/` — Integration test coverage
- **CI Output:** GitHub Actions publishes coverage summary as PR comment

---

## 4. CI Configuration

### GitHub Actions Workflow: `.github/workflows/test.yml`

```yaml
name: Test

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  test:
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, macos-latest, windows-latest]
        node-version: [18.x, 20.x]
    
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js ${{ matrix.node-version }}
        uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node-version }}
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Lint
        run: npm run lint
      
      - name: Build
        run: npm run build
      
      - name: Run Extension Tests
        run: npm run test:extension
        env:
          CI: true
      
      - name: Run Webview Tests
        run: npm run test:webview
        env:
          CI: true
      
      - name: Run Integration Tests
        run: npm run test:integration
        env:
          CI: true
      
      - name: Generate Coverage Report
        run: npm run test:coverage
      
      - name: Upload Coverage to Codecov
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info
          flags: unittests
          fail_ci_if_error: false
      
      - name: Comment Coverage on PR
        if: github.event_name == 'pull_request'
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const coverage = JSON.parse(fs.readFileSync('./coverage/summary.json', 'utf8'));
            const comment = `## Test Coverage\n\n${coverage.total.lines.pct}% lines | ${coverage.total.statements.pct}% statements`;
            github.rest.issues.createComment({
              issue_number: context.issue.number,
              owner: context.repo.owner,
              repo: context.repo.repo,
              body: comment
            });

  test-summary:
    runs-on: ubuntu-latest
    if: always()
    needs: test
    steps:
      - name: Test Summary
        run: |
          echo "✅ All tests passed" || echo "❌ Some tests failed"
```

### npm Scripts (in `package.json`)
```json
{
  "scripts": {
    "test": "npm run test:extension && npm run test:webview && npm run test:integration",
    "test:extension": "jest --testMatch='src/**/*.test.ts' --coverage",
    "test:webview": "jest --testMatch='src/**/*.test.tsx' --env=jsdom --coverage",
    "test:integration": "jest --testMatch='src/__tests__/integration/**/*.test.ts' --runInBand",
    "test:coverage": "jest --coverage --collectCoverageFrom='src/**/*.{ts,tsx}' --collectCoverageFrom='!src/**/*.d.ts'",
    "test:watch": "jest --watch",
    "test:debug": "node --inspect-brk node_modules/.bin/jest --runInBand"
  }
}
```

### Pre-commit Hook (via husky)
```bash
#!/bin/sh
# .husky/pre-commit

npm run lint -- --staged
npm run test:extension -- --bail --findRelatedTests
```

---

## 5. Testing Principles for Tank

### Defensive Testing
- **Assume everything is broken.** Each test must prove the happy path works _and_ the failure cases don't silently corrupt state.
- **Test error messages.** If an error is shown to the user, test the exact text and severity.

### Message Protocol is Sacred
- All tests on the boundary (extension host ↔ webview) are integration-grade, not unit-grade.
- Mock VS Code API, mock GitHub API, but **never mock the message protocol itself** — test it end-to-end.

### Drag-and-Drop is High-Risk
- Drag-and-drop has inherent state complexity: optimistic UI, race conditions, conflict resolution.
- **Drag-and-drop gets the most tests.** Every state transition must be covered.

### Edge Cases First
- When in doubt, test the edge case first. Happy paths are easy; edge cases hide bugs.

### Real GitHub API Shapes
- Use MSW with real API responses from `fixtures/github-api/`. Don't invent response shapes.

---

## 6. Test Development Roadmap

### Phase 1: Foundation (Week 1-2)
- Jest config, mock setup, test utilities
- GitHub API client tests
- Message protocol tests
- Extension activation tests
- Target: Extension host at 80%+

### Phase 2: Webview (Week 2-3)
- Board and Card component tests
- Drag-and-drop tests (separate from integration)
- Filter bar tests
- Theme tests
- Target: Webview at 75%+

### Phase 3: Integration & Edge Cases (Week 3-4)
- Full flow: drag → message → API → board update
- Offline recovery
- Authentication flow
- All edge cases from Section 2.4
- Target: 80%+ overall coverage

### Phase 4: Performance & Load (Week 4)
- 1000-issue board stress tests
- Pagination tests
- Message throughput tests
- Target: No regressions

---

## 7. Appendix: Test File Structure

```
src/
├── __mocks__/
│   ├── vscode.ts                    # VS Code API mock
│   └── vscode-webview.ts            # Webview API mock
├── __fixtures__/
│   ├── github-api.ts                # MSW handlers
│   ├── issues.ts                    # Issue factory
│   └── columns.ts                   # Column factory
├── __tests__/
│   ├── helpers/
│   │   ├── create-mocks.ts
│   │   ├── wait-for-message.ts
│   │   └── index.ts
│   ├── extension/
│   │   ├── github-api-client.test.ts
│   │   ├── message-handlers.test.ts
│   │   ├── state-manager.test.ts
│   │   └── activation.test.ts
│   ├── webview/
│   │   ├── Board.test.tsx
│   │   ├── IssueCard.test.tsx
│   │   ├── DragDrop.test.tsx
│   │   ├── FilterBar.test.tsx
│   │   ├── AssignMenu.test.tsx
│   │   └── Theme.test.tsx
│   ├── integration/
│   │   ├── extension-activation.test.ts
│   │   ├── drag-and-drop-flow.test.ts
│   │   ├── assign-copilot-flow.test.ts
│   │   ├── auth-flow.test.ts
│   │   ├── offline-recovery.test.ts
│   │   └── github-api-realistic.test.ts
│   └── edge-cases/
│       └── edge-cases.test.ts
├── extension/
│   ├── github-api-client.ts
│   ├── message-handlers.ts
│   ├── state-manager.ts
│   └── activation.ts
└── webview/
    ├── Board.tsx
    ├── IssueCard.tsx
    ├── DragDrop.tsx
    ├── FilterBar.tsx
    ├── AssignMenu.tsx
    └── Theme.tsx
```

---

## 8. Success Criteria

The test plan is complete when:

- ✅ All test cases in Section 2 have corresponding test files (not implementations yet)
- ✅ Jest and React Testing Library are configured
- ✅ Mock infrastructure is set up (vscode.ts, MSW handlers, factories)
- ✅ CI workflow is in place and green
- ✅ Coverage is 80%+ on extension host (first priority)
- ✅ All edge cases from Section 2.4 have at least one test
- ✅ No flaky tests (0% timeout failures on 3x runs)
- ✅ No unintended side effects from mocks (e.g., real network calls)

