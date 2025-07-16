# Chat Feature Technical Debt Register

This document tracks current technical debt and required work for the chat feature. **This is a living source of truth for remaining tasks, not a changelog.**

**Current Architecture Status**: ✅ **Unified architecture in production** | ✅ **Migration completed**
---

## 1. Chat Performance Monitoring Needed 🟡
**Severity:** 🟡 **Medium** - Production optimization

**What**: Performance metrics and monitoring for the deployed unified chat implementation

**Current Status:**
- Unified architecture deployed and functional
- No performance regression reported by users
- Missing performance monitoring and optimization data

**Immediate Impact:** Cannot identify performance bottlenecks or optimization opportunities

**Resolution Path:**
1. Add performance monitoring to production chat
2. Measure actual usage patterns and performance metrics
3. Profile re-render cycles and memory usage under real load
4. Test performance on mobile devices and slower connections
5. Compare against baseline metrics if available
6. **Implement optimizations based on findings:**
   - Virtualize the message list to handle long conversations efficiently.
   - Debounce user inputs where appropriate to prevent excessive re-renders.
   - Analyze and optimize component re-renders using the React DevTools profiler.

**Revisit Milestone:** Next performance optimization sprint

### 🔍 Reproduction Steps
1. Start local dev server: `pnpm turbo run dev --filter apps/app`.
2. Navigate to `http://localhost:3000/chat` and open Chrome DevTools → Performance.
3. Send 20 rapid messages; record.
4. Verify that no custom metrics (`chat_first_token_latency_ms`, `chat_render_duration_ms`) appear in the network tab or PostHog.

### 📂 Code Locations
- `packages/analytics/` – metric definitions.
- `packages/observability/client.ts` – metrics dispatcher.
- `apps/app/app/(authenticated)/chat/components/MessageList.tsx` – heavy re-render hotspot.

### ✅ Acceptance / Validation
- PostHog dashboard "Chat-Perf" displays above metrics for every conversation.
- Lighthouse performance score ≥ 90 on `/chat`.
- CI job `pnpm test:perf-chat` passes without regressions.

### 🛠️ Quick Commands
```bash
pnpm ts-node scripts/tech-debt/latency-smoke.ts --url http://localhost:3000/chat
```

---

## 2. Production Edge Case Testing 🟡
**Severity:** 🟡 **Medium** - Production robustness

**What**: Comprehensive testing of edge cases and stress scenarios in production environment

**Current Status:**
- Basic functionality working in production
- Core user flows validated
- Edge cases and stress scenarios not thoroughly tested

**Untested Scenarios:**
- Large document upload (>10MB) behavior
- Network interruptions during streaming
- Concurrent user sessions and race conditions
- Error recovery edge cases
- Cross-browser compatibility validation

**Immediate Impact:** Potential unknown failure modes in edge scenarios

**Resolution Path:**
1. Set up comprehensive edge case testing in production-like environment
2. Test large document upload scenarios with various file sizes
3. Simulate network interruptions and validate error recovery
4. Perform cross-browser compatibility testing
5. Load test with concurrent operations

**Revisit Milestone:** Next quality assurance sprint

### 🔍 Reproduction Steps
1. Run Playwright suite: `pnpm test:e2e -- --grep @edge`.
2. Observe skipped tests for large uploads, network drops, and multi-session scenarios.

### 📂 Code Locations
- `e2e/enterprise-security.spec.ts` – template for network-interruption scenarios.
- `e2e/comprehensive-flows.spec.ts` – extend for large-file tests.

### ✅ Acceptance / Validation
- New tests cover: 20 MB file upload, offline-offline-online hand-off, 3 parallel sessions.
- All pass in CI on Chromium, Firefox, WebKit.

### 🛠️ Quick Commands
```bash
pnpm ts-node scripts/tech-debt/load-test-edge.ts
```

---

## 4. Mock Workspace Integration ⚠️

**What**: File upload dropdown includes "Add from Workspace" option that only shows toast notification instead of actual functionality.

**Why it was not done**: Implemented UI scaffold for future workspace document integration while maintaining development velocity.

**Immediate Impact**:
- User expectation mismatch - feature appears available but isn't functional
- Mock telemetry events may skew analytics data
- Additional UI complexity without corresponding backend capability
- Potential user frustration with "coming soon" messaging

**Suggested Resolution Path**:
1. Replace mock toast with actual workspace document API integration
2. Implement permissions and access control for workspace files
3. Add workspace document browser/picker interface
4. Create workspace file metadata and indexing system
5. Add proper error handling for workspace access failures
6. Implement workspace document caching and performance optimization

**Revisit Milestone**: When workspace/collaborative features are prioritized (v0.5.0)

**Dependencies**: 
- Workspace document storage API
- User permission system
- Document indexing service
- File browser component library

### 🔍 Reproduction Steps
1. Open `/chat` and click "Add from Workspace".
2. Toast "Coming soon" appears; no picker shown.

### 📂 Code Locations
- `apps/app/app/(authenticated)/chat/page.tsx` – `AddFromWorkspaceButton`.
- `packages/storage/client.ts` – target integration point.

### ✅ Acceptance / Validation
- Clicking button opens workspace file picker modal.
- Selecting a file inserts it into the chat and uploads succeeds (`200 OK /api/storage/upload`).

### 🛠️ Quick Commands
```bash
pnpm ts-node scripts/tech-debt/mock-workspace-upload.ts
```

---

## 6. Missing Error Recovery & Retry Logic ⚠️

**What**: Network failures and streaming errors cause silent drops with basic error messages, no retry mechanisms or exponential backoff.

**Why it was done**: Focused on fixing immediate streaming parser issues without implementing comprehensive error recovery. Added basic error feedback but no retry infrastructure.

**Immediate Impact**:
- **Partial resilience only** – A single automatic retry is attempted for 5xx/429 errors; other transient failures (e.g., offline, 4xx, DNS) still cause permanent drops.
- **User friction** – Users still need to retry manually for most network hiccups.
- **Silent failures** – Some error conditions remain un-surfaced.
- **Production reliability** – Limited auto-retries mean overall resilience is still below target.

**Technical Details**:
```typescript
// Simplistic retry: one additional attempt for certain errors
if (retryOnFailure && chatError.retryable) {
  await delay(retryDelay);
  return sendMessage({ ...options, retryOnFailure: false }, ...);
}
// No exponential back-off and no handling for offline/drop scenarios.
```

**Suggested Resolution Path**:
1. Implement exponential backoff retry queue for transient failures
2. Add network error detection and automatic retry logic
3. Create user-friendly error messages with retry options
4. Implement connection state monitoring and recovery
5. Add comprehensive error logging with correlation IDs

**Revisit Milestone**: **MEDIUM** - Before production deployment for enterprise customers

### 🔍 Reproduction Steps
1. In `/chat`, enable Chrome DevTools → Network → Simulated 3G, tick "Offline" mid-stream.
2. Observe spinner freezes; no retry, console shows `ERR_INTERNET_DISCONNECTED`.

### 📂 Code Locations
- `apps/app/app/(authenticated)/chat/services/ChatOperationsService.ts` – `handleStream`.
- `apps/app/app/(authenticated)/chat/hooks/use-unified-chat-operations.ts` – missing retry queue.

### ✅ Acceptance / Validation
- Transient network loss auto-retries ≤ 3 times with exponential back-off.
- User sees inline "Reconnecting…" banner.
- Jest test `chat-retry.unit.test.ts` passes.

### 🛠️ Quick Commands
```bash
pnpm ts-node scripts/tech-debt/network-fault-injector.ts --url http://localhost:3000/chat
```

---

## 7. Correlation ID & Observability Gaps 🟡

**UPDATE**: Backend correlation ID implementation completed in API layer

**What was completed**:
- ✅ All API endpoints now include correlation IDs in responses
- ✅ Structured error logging with correlation tracking implemented
- ✅ Request tracing available for debugging across API boundaries

**Remaining frontend work**:
- 🟡 **Frontend correlation ID extraction** - Extract and log correlation IDs from API responses  
- 🟡 **Frontend log correlation** - Link frontend logs with backend correlation IDs
- 🟡 **User session context** - Add session context to frontend logging

**Revised Criticality**: **MEDIUM** - Core infrastructure complete, frontend integration needed

**Suggested Resolution Path**:
1. Extract correlation IDs from API response headers
2. Add correlation IDs to all frontend console.log statements
3. Implement centralized frontend logging with correlation context
4. Add user session tracking to frontend logs

**Revisit Milestone**: **Phase 3** - After core functionality stabilized

### 🔍 Reproduction Steps
1. Send any chat request and inspect response headers in DevTools – note `x-correlation-id` present.
2. Search console logs – correlation id absent.

### 📂 Code Locations
- `packages/observability/client.ts` – log enrichment function.
- `apps/app/app/(authenticated)/chat/ChatInterface.tsx` – request handler.

### ✅ Acceptance / Validation
- Every log line related to chat includes `cid=<uuid>`.
- Kibana dashboard can filter by correlation id end-to-end.

### 🛠️ Quick Commands
```bash
pnpm ts-node scripts/tech-debt/correlation-check.ts
```

---

## 12. Oversized Text Input Field 🟡

**What**: The chat message textarea has excessive padding/margins and a fixed minimum height, wasting vertical space and limiting visible conversation context.

**Why it was done**: Initial design prioritised a spacious input but did not account for viewport height on smaller laptops.

**Immediate Impact**:
- Reduces the number of messages visible above the fold.
- Creates unnecessary scroll friction when reviewing prior context.

**Suggested Resolution Path**:
1. Reduce internal padding/margins.
2. Lower the default min-height (e.g., 2 rem) and rely on `autoGrow` as the user types.
3. Decrease border thickness to 1 px.
4. Validate accessibility (contrast, focus outline).

**Revisit Milestone**: Phase 3 – UX Enhancements

### 🔍 Reproduction Steps
1. Navigate to `/chat` on a 13-inch laptop.
2. Observe that only ~6 messages are visible before scrolling.
3. Compare after shrinking the textarea via DevTools – chat history visibility increases.

### 📂 Code Locations
- `packages/design-system/components/ui/textarea.tsx` – padding & min-height.
- `apps/app/app/(authenticated)/chat/page.tsx` – textarea variant usage.

### ✅ Acceptance / Validation
- Textarea starts at ≤ 2 rem height on page load.
- At least 20 % more chat messages visible compared to current production.
- Auto-expands smoothly when content exceeds one line.

### 🛠️ Quick Commands
```bash
pnpm storybook --docs --open "Textarea/Compact"
```

---

## 13. Prompt Library Button Size Discrepancy 🟡

**What**: The "Prompt Library" button is disproportionately large relative to its usage frequency.

**Why it was done**: Button reused default primary sizing without a compact variant.

**Immediate Impact**:
- Consumes horizontal space next to helper text.
- Visual imbalance in the input toolbar.

**Suggested Resolution Path**:
1. Measure current dimensions.
2. Introduce a compact style (icon-only at ≥ 44 × 44 px to satisfy WCAG touch target).
3. Add tooltip and visually-hidden label for screen-reader discoverability.

**Revisit Milestone**: Phase 3 – UX Enhancements

### 🔍 Reproduction Steps
1. Open `/chat` and focus on the toolbar below the textarea.
2. Note button occupies ~80 px width.
3. Inspect via DevTools – confirm 48 px+ height.

### 📂 Code Locations
- `apps/app/app/(authenticated)/components/prompt-library/simple-prompt-library.tsx` – button markup.
- `apps/app/app/(authenticated)/chat/page.tsx` – button placement.

### ✅ Acceptance / Validation
- Button footprint ≤ 44 × 44 px on all breakpoints while remaining accessible.
- Tooltip appears on hover/focus and announces via screen reader.

### 🛠️ Quick Commands
```bash
pnpm storybook --docs --open "PromptLibrary/Button Size"
```

---

### **🟡 MEDIUM (Future Enhancements)**
- **#4** Mock Workspace Integration
- **#7** Frontend Correlation ID Integration
- **Timeline**: Post-core completion

---

### **❌ What Needs Attention**
- **Edge Case Testing**: Comprehensive testing of stress scenarios and edge cases

### **📊 Current Impact Assessment**
- **Platform Benefits**: 100% achieved - Architecture stable and in production
- **Developer Benefits**: 70% achieved - Unified patterns available, legacy cleanup needed
- **Customer Benefits**: 80% achieved - Improved stability delivered, monitoring needed
- **Maintenance**: 30% achieved - Legacy cleanup urgent for developer experience

### **💡 Next Priority**
**Focus on legacy cleanup and production optimization**

**Immediate Actions**:
1. Remove unused legacy hooks and adapters (HIGH PRIORITY)
2. Add performance monitoring to production
3. Comprehensive edge case testing
4. Update documentation and development guidelines

---

## 9. Lack of Rich Feedback Systems 🟡
**Severity:** 🟡 **Medium** - User experience polish

**What**: The interface provides basic feedback (e.g., loading spinners) but lacks richer, more contextual feedback mechanisms.

**Why it was not done**: The focus was on core functionality and stability during the architecture migration.

**Immediate Impact**:
- The application can feel less responsive and communicative.
- Users may not have a clear understanding of the system's status during operations like document processing.

**Suggested Resolution Path**:
1. Implement real-time "typing..." indicators for the assistant.
2. Use determinate progress bars for document uploads and processing to provide clear expectations.
3. Introduce subtle success animations (e.g., checkmarks) for completed actions.
4. Add contextual tooltips on hover for icon buttons to explain their function.

**Revisit Milestone**: Phase 3 - UX Enhancements

### 🔍 Reproduction Steps
1. Upload a 10 MB PDF; note spinner vs progress bar.
2. Observe no "typing…" indicator when assistant is generating.

### 📂 Code Locations
- `packages/design-system/components/ProgressBar.tsx` – to reuse.
- `apps/app/app/(authenticated)/chat/components/AssistantTypingIndicator.tsx` – TODO new.

### ✅ Acceptance / Validation
- Determinate progress bar during upload reflects bytes sent.
- Typing indicator visible during SSE stream if ≥ 500 ms gap.

### 🛠️ Quick Commands
```bash
pnpm storybook --docs --open "Chat/Streaming/Visual Feedback"
```

---

## 10. Broken Unit-Tests & CI Quality Gates 🔴
**Severity:** 🔴 **High** – Release blocker

**What**: The unit-test gate is still red (39 failures), visual-regression step is not wired into CI, and skipped-test detection/coverage enforcement are inoperative.

### 🔍 Reproduction Steps
1. `cd apps/app && npm run test:unit` – observe ≥39 failing tests across multiple suites.
2. `npm run test:unit -- __tests__/unit/chat-interface.unit.test.tsx` – chat-interface still has 1 failing test.
3. Commit a test with `.skip` and push – CI passes because `test-results.json` is never generated.
4. Push a PR – **Verify** job fails at "Run Tests with Coverage" or visual step due to missing scripts.

### 📂 Code Locations
- `__tests__/unit/` – failing suites (`collaboration-auth`, `chat-api`, `prompt-library`, etc.).
- `apps/app/__tests__/unit/chat-interface.unit.test.tsx` – input-state failure.
- `.github/workflows/mvp-testing.yml` – mis-wired json reporter & visual-test steps.
- `apps/app/package.json` – missing root-level `test:visual` script.
- `apps/app/app/api/` – server-only modules imported by client tests.

### ✅ Acceptance / Validation
- `npm run test:unit` returns **0 failed / 0 skipped**.
- CI job `Verify & Test` passes with:
  - JSON test report generated and parsed (skipped-test guard triggers on any skip).
  - Coverage thresholds met (≥90 % functions, 80 % lines, 70 % branches).
  - Visual-regression step executes and screenshots match baselines.
- No server-only imports in client test context.

### 🛠️ Quick Commands
```bash
# Run unit tests with json report
NODE_ENV=test vitest run --coverage --reporter=json --outputFile=test-results.json

# Execute visual regression locally (needs Storybook on :6006)
npm run --workspace apps/storybook dev &
npm run --workspace apps/app test:visual

# CI verify step locally (requires act)
act pull_request -j verify
```

---

## 11. Regex-Heavy JSON Filter Performance 🟡
**Severity:** 🟡 **Medium** – Performance / Maintainability

**What**: `stripCitationJsonDuringStreaming()` uses multiple global regexes executed on every render tick during streaming. Large responses (>15 kB) could incur noticeable CPU on low-end devices.

**Resolution Path**:
1. Memoize processed content per token index or use incremental diff instead of full regex replacement each frame.  
2. Benchmark CPU usage on low-power mobile under long streaming sessions.  
3. Consider moving filtering to Web Worker if necessary.

**Revisit Milestone**: Performance optimization sprint

### 🔍 Reproduction Steps
1. Open `/chat`, send 3000-character message; monitor CPU in Chrome profiler.
2. Notice `stripCitationJsonDuringStreaming()` dominates CPU.

### 📂 Code Locations
- `packages/ai/lib/stripCitationJsonDuringStreaming.ts`

### ✅ Acceptance / Validation
- CPU usage ≤ 50 ms per 1 kB chunk on M1 MacBook.
- Web Worker offloads regex if message size > 16 kB.

### 🛠️ Quick Commands
```bash
pnpm ts-node scripts/tech-debt/regex-bench.ts
```

---

### New Tech-Debt Surfaced (Post-Implementation)
2. **Feed-Ready Flicker** – `NotificationsTrigger` disappears briefly while \
`isFeedReady` toggles. Add a skeleton or keep the icon disabled until ready to \
avoid layout shift.
3. **Unnecessary Re-renders in NotificationsProvider** – The `onUserTokenExpiring` \
callback passed to `KnockProvider` is re-created on every render of \
`NotificationsProvider`. This can cause unnecessary re-renders of the \
`KnockProvider` and its children when auth state changes, even if the user token \
remains the same. The callback should be memoized with `useCallback`.
4. **Env Safety in Preview Builds (Not debt)** – `KNOCK_SIGNING_KEY` is now \
required. Preview/CI environments must either supply a stub value or set \
`SKIP_ENV_VALIDATION=true` to prevent build failures.
5. **Singleton Service & State Collision** – `ChatOperationsService` is a \
module-level singleton. Multiple browser tabs will share the same instance, causing \
`abortController` and polling timers to collide. An action in one tab can cancel an \
action in another.
6. **Polling Memory Leak** – The polling mechanism in `ChatOperationsService` is \
never cleaned up on component unmount, leading to memory leaks and stray network \
requests when navigating away from the chat page.
7. **Stale Hook Dependencies** – `useCallback` hooks in \
`use-unified-chat-operations.ts` are missing `dispatch` in their dependency arrays, \
creating a risk of stale closures, flagged by ESLint's `exhaustive-deps` rule.
8. **Divergent State APIs** – The feature has two ways to access state: the \
low-level `useUnifiedChat` hook and the high-level `useUnifiedChatOperations` hook. \
This bypasses the service layer, creating an ambiguous and unsafe API surface.

---

## Debt Logging Best Practice

1. **Template First** – Every new debt entry must contain:
   - `### 🔍 Reproduction Steps`
   - `### 📂 Code Locations`
   - `### ✅ Acceptance / Validation`
   - `### 🛠️ Quick Commands`
2. **Granularity** – One issue = one root-cause. Split if >1 remediation path.
3. **Zero-Context Rule** – A mid-level dev unfamiliar with the feature must be able to reproduce and fix using only the entry as the starting point.
4. **Automation** – Prefer scripts or failing tests over prose explanations.
5. **Lifecycle** – Update status on every PR that touches the area; mark **RESOLVED** then archive after verification sprint.
6. **CI Enforcement** – Lint fails if Critical/High items miss mandatory fields (see `scripts/tech-debt/validate-log.ts`).
7. **Immutable History** – Amend entries; never delete. Use mark **RESOLVED** for resolved items.