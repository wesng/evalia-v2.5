# 🧪 TESTING STRATEGY - SINGLE SOURCE OF TRUTH

**Status**: 🚨 **CRITICAL ENTERPRISE FAILURE** - Testing infrastructure requires immediate intervention  
**Last Updated**: December 19, 2024 - CTO EMERGENCY AUDIT  
**Compliance**: ❌ **COMPLETELY NON-COMPLIANT** - SOC2/ISO certification impossible

---

## 📋 What Is Being Tested

### **Unit Tests**
- **Business Logic**: PDF parsing, error handling, trust calculations
- **React Components**: UI components with user interactions
- **Utilities**: Helper functions and data transformations
- **Framework**: Vitest + React Testing Library + jsdom

### **Integration Tests** 
- **API Routes**: Next.js API endpoints with request/response validation
- **Authentication**: Auth flows and security validation
- **External Services**: AI services, file storage, collaboration
- **Framework**: Vitest + node-mocks-http + custom mocks

### **End-to-End Tests**
- **Critical User Flows**: Document upload, analysis, collaboration
- **Cross-Browser**: Chrome, Firefox, Safari compatibility
- **Framework**: Playwright

---

## 📁 Where Tests Live

```
├── __tests__/
│   ├── unit/                     # Unit tests for components & logic
│   │   ├── *.unit.test.tsx       # React component tests
│   │   └── *.unit.test.ts        # Business logic tests
│   ├── integration/              # API and service integration tests
│   │   └── *.integration.test.ts # API endpoint tests
│   └── setup/                    # Test configuration
├── e2e/                          # End-to-end tests
│   └── *.spec.ts                 # Playwright E2E tests
├── test-setup/                   # Test environment setup
│   ├── unit.setup.ts            # Unit test configuration
│   └── integration.setup.ts     # Integration test configuration
└── test-fixtures/                # Test data and sample files
    └── sample-contract.pdf       # Sample files for testing
```

### **Naming Conventions**
- Unit tests: `ComponentName.unit.test.tsx` or `moduleName.unit.test.ts`
- Integration tests: `api-name.integration.test.ts`
- E2E tests: `feature-name.spec.ts`

---

## 🚀 How to Run Tests

### **Local Development**
```bash
# Unit tests (56/64 passing - 8 failures)
npm run test:unit

# Integration tests (32/54 passing - 22 failures)
npm run test:integration

# End-to-end tests (BROKEN - Playwright/Vitest conflict)
npm run test:e2e

# Watch mode for development
npm run test:watch

# Coverage report (not generating in CI)
npm run test:coverage
```

### **⚠️ KNOWN BROKEN COMMANDS**
```bash
# These currently fail - DO NOT USE until fixed:
npm run test:e2e           # Playwright trying to run Vitest tests
npm run test:critical      # Depends on broken E2E tests
turbo test                 # Root-level test command not working

# Working specific test files:
npx vitest run __tests__/unit/error-handling.unit.test.ts  # 15/15 ✅
npx vitest run __tests__/unit/pdf-parser.unit.test.ts      # 21/21 ✅  

# Failing test suites:
npx vitest run __tests__/integration/chat.integration.test.ts         # 0/10 ❌
npx vitest run __tests__/unit/trust-upload.unit.test.tsx             # 0/6 ❌
```

### **CI/CD Pipeline Status**
- **GitHub Actions**: ⚠️ Running but not blocking merges due to test failures
- **Quality Gates**: 🚨 **NON-FUNCTIONAL** - tests failing, deploys proceeding  
- **Coverage Thresholds**: ❌ Not enforced due to broken coverage reporting

---

## 📈 Current Coverage & Tracking

### **⚠️ Coverage Tracking Status**
- **Provider**: V8 (built into Vitest) - **locally only**
- **Thresholds**: 80% lines, 80% functions, 70% branches - **NOT ENFORCED**
- **Reports**: Generated in `coverage/` directory - **not in CI**

### **🚨 Live Metrics (BROKEN)**
- **CI Status**: ![Tests](https://github.com/your-org/evalia/actions/workflows/mvp-testing.yml/badge.svg) ⚠️ **Failing**
- **Coverage**: ❌ **No coverage reports in CI artifacts**
- **Test Results**: ⚠️ Available but showing failures in GitHub Actions

### **📊 Actual Coverage Status**
- **Unit Tests**: ~60% estimated coverage (8/64 tests failing)
- **Integration Tests**: ~40% API coverage (22/54 tests failing)
- **E2E Tests**: **0% coverage** (completely broken)
- **Critical Paths**: **Partially covered** - authentication works, chat broken

---

## 🚫 Gaps and Known Risks

### **🚨 CRITICAL INFRASTRUCTURE FAILURES**
- **E2E Tests Completely Broken**: Playwright trying to run Vitest tests, causing complete failure
- **Chat API Has No Input Validation**: All 10/10 integration tests failing with 500 errors
- **Collaboration Auth Import Error**: Server-only modules breaking test environment
- **Trust Upload Components Missing Router Context**: 6/6 tests failing with router mount errors
- **Missing Upload Indicators**: Chat interface tests failing on missing UI elements
- **Trust Score Color Logic**: Missing implementation causing display test failures

### **🔧 API IMPLEMENTATION PROBLEMS**
- **Chat API**: No validation, always returns 500 instead of proper error codes (400/503)
- **Error Code Inconsistency**: APIs returning 500 for validation errors instead of 400
- **No Rate Limiting**: Integration tests expecting rate limiting that doesn't exist
- **Missing Content Filtering**: No inappropriate content detection implemented
- **AI Service Error Handling**: Not distinguishing between validation and service errors

### **📊 ACTUAL TEST STATUS (REALITY CHECK)**
- **Unit Tests**: 56/64 passing (87.5%) - **8 CRITICAL FAILURES**
- **Integration Tests**: 32/54 passing (59%) - **22 CRITICAL API FAILURES**  
- **E2E Tests**: **COMPLETELY BROKEN** - Vitest/Playwright configuration conflict
- **Coverage**: No actual coverage reports generated in CI
- **Quality Gates**: Non-functional due to test failures

### **🏗️ MISSING ENTERPRISE INFRASTRUCTURE**
- [ ] **No functional CI/CD quality gates** (tests don't block deployment)
- [ ] **No coverage reporting in CI** (Codecov, SonarQube not configured)
- [ ] **No security scanning** (CodeQL, Snyk not in workflow)
- [ ] **No performance testing** (load testing incomplete)
- [ ] **No accessibility testing** (WCAG compliance missing)
- [ ] **No database integration tests** (Prisma/DB layer untested)
- [ ] **No visual regression testing** (UI changes untracked)
- [ ] **No cross-browser testing in CI** (only Chromium in CI)

### **📋 TECHNICAL DEBT CRITICAL ISSUES**
- **Playwright Configuration Conflict**: E2E tests trying to run unit tests
- **Monorepo Test Scripts**: Root-level test commands not working properly
- **Mock Strategy Incomplete**: External services hit real APIs in tests  
- **Environment Configuration**: Test environment variables not properly isolated
- **Test File Organization**: Mixed test types in wrong directories
- **Import Path Resolution**: Some tests still using incorrect paths

### **🔐 ENTERPRISE COMPLIANCE BLOCKERS**
- **No SOC2 Audit Trail**: No logging/monitoring of test execution
- **No Security Testing**: Zero penetration testing or vulnerability scans
- **No Data Privacy Testing**: GDPR/privacy compliance completely untested
- **No Backup/Recovery Testing**: Disaster recovery scenarios missing
- **No Multi-tenant Testing**: Collaboration isolation not validated

---

## 🛠 How Engineers Should Contribute

### **Definition of Done**
All new code must include:
- ✅ Unit tests for business logic and components
- ✅ Integration tests for API endpoints
- ✅ E2E tests for new user workflows
- ✅ Tests pass locally before submitting PR

### **Writing Tests**

#### **Unit Tests**
```typescript
// __tests__/unit/MyComponent.unit.test.tsx
import { render, screen } from '@testing-library/react';
import { expect, test, describe } from 'vitest';
import MyComponent from '@/components/MyComponent';

describe('MyComponent', () => {
  test('renders correctly', () => {
    render(<MyComponent />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });
});
```

#### **Integration Tests**
```typescript
// __tests__/integration/my-api.integration.test.ts
import { describe, test, expect } from 'vitest';
import { createMocks } from 'node-mocks-http';

describe('My API', () => {
  test('handles valid request', async () => {
    const { POST } = await import('@/app/api/my-endpoint/route');
    // Test implementation
  });
});
```

#### **E2E Tests**
```typescript
// e2e/user-workflow.spec.ts
import { test, expect } from '@playwright/test';

test('user can upload and analyze document', async ({ page }) => {
  // Complete user workflow test
});
```

### **Test Requirements by Feature Type**

| Feature Type | Required Tests |
|--------------|----------------|
| **React Component** | Unit tests with user interactions |
| **API Endpoint** | Integration tests with validation |
| **Business Logic** | Unit tests with edge cases |
| **User Workflow** | E2E tests end-to-end |
| **Utility Function** | Unit tests with error handling |

### **Before Submitting PR**
1. Run `npm run test` locally - all tests must pass
2. Run `npm run test:coverage` - meet coverage thresholds
3. Add tests for any new functionality
4. Update this README if adding new test patterns

---

## 🔧 Test Configuration

### **Vitest Configuration**
- **Unit**: `vitest.unit.config.ts` - jsdom environment for React components
- **Integration**: `vitest.integration.config.ts` - node environment for API tests
- **Setup Files**: `test-setup/` directory contains environment configuration

### **Playwright Configuration**
- **Config**: `playwright.config.ts`
- **Browsers**: Chromium, Firefox, WebKit
- **Environments**: Desktop and mobile viewports

### **Mocking Strategy**
- **API Services**: Mock external APIs in integration tests
- **Authentication**: Mock auth for component tests
- **File Operations**: Mock file uploads and storage

---

## 📚 Resources

- **Test Examples**: See `__tests__/unit/error-handling.unit.test.ts` for patterns
- **Mock Examples**: See `__tests__/integration/auth-security.integration.test.ts`
- **E2E Examples**: See `e2e/critical-flows.spec.ts`
- **CI Configuration**: `.github/workflows/test.yml`

---

## ⚡ Quick Reference

```bash
# Development workflow
npm run test:watch           # Watch mode during development
npm run test:unit           # Quick unit test run
npm run test:integration    # API integration tests
npm run test:e2e           # Full end-to-end tests
npm run test:coverage      # Generate coverage report

# Debugging
npx vitest run --reporter=verbose    # Detailed test output
npx playwright test --debug         # Debug E2E tests
```

---

*This document is the single source of truth for testing strategy. For implementation progress and changes, see `README-TESTING-CHANGELOG.md`.* 