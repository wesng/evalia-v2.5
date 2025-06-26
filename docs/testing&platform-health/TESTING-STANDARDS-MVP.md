# Testing Standard – MVP Phase

**Version**: 1.2  
**Effective**: 2025-06-26  
**Owner**: Platform Engineering  
**Status**: Adopted

---

## 1 · Goal
Deliver **just-enough** automated tests to catch regressions daily while preserving MVP velocity.

## 2 · Guiding Principles
1. **Fast feedback** – ≤ 60 s pre-commit, ≤ 6 min PR.  
2. **Lean pyramid** – unit & component before E2E.  
3. **Single-responsibility tests** – one behaviour, one layer.  
4. **Critical paths are sacred** – must never break.  
5. **Tests are code** – reviewed, refactored, deleted when obsolete.

## 3 · Test Layers & Tooling

| Layer          | Scope                                       | Tooling                                                                     | Target Coverage / Criteria                       | When Run                        |
|----------------|---------------------------------------------|-----------------------------------------------------------------------------|--------------------------------------------------|---------------------------------|
| **Unit**       | Pure TS/TSX logic, utils, hooks             | **Vitest** + React Testing Library                                          | 70 % **branches** (85 % in `/critical/**`)        | Pre-commit, PR                 |
| **Component**  | Stateful UI components (no full-page flows) | Storybook + Playwright **component**                                        | Snapshot + a11y pass                             | PR                              |
| **Contract**   | API routes & third-party boundaries         | **Pact** *(Planned – Q3 2025)*                                              | All public contracts verified                    | PR on `/api/**`, Nightly        |
| **AI Prompt**  | Prompt templates & guard-rails              | Vitest + Prompt Snapshot Harness (`packages/testing/prompt-harness`)        | 100 % of prompts; safety assertions pass         | PR                              |
| **End-to-End** | Critical journeys (≤ 10)                    | Playwright (Chromium)                                                       | Listed journeys below                            | Post-merge, Nightly (x-browser) |
| **Resilience** | Chaos & latency faults                      | Playwright + **MSW** fault-injection harness *(Planned – Q3 2025)*          | Pass on 5xx, timeouts, network drops             | Nightly                         |

### Critical Journeys (E2E)
1. Upload PDF → receive trust score.  
2. Chat with AI about document.  
3. Admin signs in & views reports.  
*Total E2E budget: 30 s per journey.*

## 4 · Coverage Gates
CI **fails** if any of the following are true:  
- Unit + Component coverage < 70 % **branches** overall *or* < 85 % in `/critical/**`.  
- Any contract test fails (once layer implemented).  
- Any AI safety, Resilience, or E2E journey fails.

## 5 · Directory Convention
Tests are co-located with the code they test or in the root `__tests__` directory.
```
__tests__/
  unit/<name>.unit.test.ts[x]
  component/<name>.component.test.tsx
  contract/<name>.contract.test.ts
  prompts/<name>.prompt.snap.test.ts
e2e/
  <feature>.spec.ts
```
## 6 · Mocking & Data
- Use **MSW** for HTTP mocks (browser & node).
  - Install: `npm install -D msw`
  - Init service worker: `npx msw init apps/storybook/public/ --save`
- Golden fixtures in `test-fixtures/` with **age check** (< 30 days).
- Shared helpers in `test-setup/`.

## 7 · CI Workflow
1. **Pre-commit** – Husky script runs `lint:check` and `typecheck` on any staged `.ts` or `.tsx` files.
2. **PR** – Full unit, component, AI prompt, contract verify *(when ready)*; branch coverage gate.
3. **Post-merge** – E2E suite (parallel shards).
4. **Nightly** – Contract verify *(planned)*, cross-browser E2E (Chromium, WebKit), Resilience suite *(planned)*.

## 8 · Mutation & AI Safety Testing
- **Planned** – `stryker-js` weekly on pure-function packages; target ≥ 70 % mutant kill-rate.
- Assert zero-PII leaks in AI responses (regex + policy checks).
- Stub & chaos-inject OpenAI and other external failures (Resilience layer).

## 9 · Flaky Test Policy
- Flake budget: ≤ 2 % over 14 days.  
- Tests flaking twice are quarantined or fixed within 24 h.

## 10 · Ownership
- Feature teams own their tests.  
- `@qa-leads` own E2E, Resilience, and CI infrastructure.  
- **Code-review checklist** ensures no duplicate assertions across layers.

## 11 · Review Cycle
- Metrics reviewed fortnightly.

---