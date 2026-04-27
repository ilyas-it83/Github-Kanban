# Project Context

- **Owner:** Developer
- **Project:** Github-Kanban — A GitHub-powered Kanban board VS Code extension with rich drag-and-drop UI for managing issues, assigning to Copilot for AI development
- **Stack:** TypeScript, VS Code Extension API, Webview (React), GitHub API (Octokit), CSS/Kanban UI
- **Created:** 2026-04-27

## Learnings

### Test Infrastructure Architecture (2026-04-27)

**Key Decisions:**
- Jest + React Testing Library for all tests (extension host, webview, integration)
- Message protocol boundary is the critical seam; never mock it — test end-to-end
- MSW (Mock Service Worker) for GitHub API mocking; realistic API responses via fixtures
- Separate test suites: unit (extension), unit (webview), integration, edge-cases
- 80%+ coverage target for unit+integration combined; 100% edge case coverage required

**High-Risk Areas:**
- Drag-and-drop state transitions (optimistic UI, race conditions, conflict resolution)
- Message protocol boundary (extension host ↔ webview communication)
- Offline recovery and network error handling
- GitHub API rate limiting and authentication flow

**Test-First Approach:**
- Edge cases tested before happy paths (happy paths are easy, edge cases hide bugs)
- All 18 edge cases from test plan mapped to specific test scenarios
- Performance tests (1000+ issue boards) included from day one

**Infrastructure Setup:**
- MSW handlers for realistic GitHub API responses (real response shapes from fixtures)
- Mock utilities in `src/__tests__/helpers/` (createMockExtensionContext, waitForMessage, etc.)
- CI workflow runs tests on ubuntu/macos/windows + node 18/20 for compatibility
- Pre-commit hook runs lint + affected tests via husky

**Drag-and-Drop Testing Strategy:**
- Separate unit tests for drag event handlers
- Separate unit tests for card position updates
- Integration test for full flow: drag → message → API → board update
- Optimistic UI must move card immediately, then confirm/revert based on API response
- Must handle rapid successive drags (race condition protection)

## Team Coordination (2026-04-27)

**Full Build Completed:** Test strategy fully planned and approved. Orchestration log: `2026-04-27T16:17:40Z-tank.md`. Full test plan: `docs/test-plan.md` (60+ test cases).

**Key Interdependencies:**
- Morpheus must scaffold Jest config, mock utilities, @vscode/test-electron preset
- Neo's API client implementation will be validated against test cases covering 401/403/429/timeout scenarios
- Trinity's components must be testable (avoid complex refs, simple state) to achieve 80%+ coverage
- Protocol boundary tests require both sides to be fully implemented before round-trip testing

**Decision Tracked:** "Comprehensive Test Strategy for Github-Kanban" (`.squad/decisions/decisions.md`) mandates Jest + RTL + MSW, end-to-end protocol testing, 100% edge case coverage.

**Coverage Targets:**
- 85%+ extension host tests
- 80%+ webview component tests
- 80%+ combined unit+integration
- 100% edge case coverage (all 18 scenarios)
- CI on ubuntu/macos/windows + node 18/20

**Next Phase:** Week 1-2 = extension host tests (auth, API client, state store). Must complete before Neo/Trinity work is merged without tests.
