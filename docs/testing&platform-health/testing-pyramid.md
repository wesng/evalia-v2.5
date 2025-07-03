# Testing Pyramid Documentation

## Overview

This document outlines our testing strategy following the testing pyramid approach: unit tests (base), integration tests (middle), and end-to-end tests (top), with visual regression testing as a specialized layer.

## Testing Strategy

### 1. Unit Tests (Foundation - 70% of tests)
**Purpose**: Test individual functions and components in isolation
**Tools**: Vitest, Testing Library, MSW
**Coverage Target**: 90% functions, 80% lines/statements, 70% branches

#### Current Status
- **Location**: `__tests__/unit/`
- **Config**: `vitest.unit.config.ts`
- **Command**: `npm run test:unit`
- **Coverage**: 8.15% overall, 70.91% branches (needs improvement)

#### Test Categories
- Component behavior tests
- Utility function tests
- Hook tests
- API route handler tests (mocked)
- State management tests

#### Quality Standards
- Each test should focus on a single behavior
- Tests must be deterministic and fast (<50ms each)
- Use proper mocking for external dependencies
- Include edge cases and error scenarios

### 2. Integration Tests (Middle - 20% of tests)
**Purpose**: Test component interactions and API integrations
**Tools**: Vitest, Supertest for API testing
**Coverage Target**: Critical user flows and API contracts

#### Current Status
- **Location**: `__tests__/integration/`
- **Config**: `vitest.integration.config.ts`  
- **Command**: `npm run test:integration`
- **Status**: Basic API integration tests implemented

#### Test Categories
- API endpoint integration with database
- Component integration with real hooks
- Authentication flows
- File upload/processing workflows
- Database transaction tests

### 3. End-to-End Tests (Top - 10% of tests)
**Purpose**: Test complete user workflows
**Tools**: Playwright
**Coverage Target**: Critical business flows

#### Current Status
- **Location**: `e2e/`
- **Config**: `playwright.config.ts`
- **Command**: `npm run test:e2e`
- **Status**: Comprehensive critical flows implemented

#### Test Categories
- **Critical flows** (`@critical` tag): MVP functionality
- **Comprehensive flows**: Extended user scenarios
- **Enterprise security**: Security and compliance validation
- **Performance**: Load testing and optimization

### 4. Visual Regression Tests (Specialized Layer)
**Purpose**: Prevent UI regressions and maintain design consistency
**Tools**: Playwright + Storybook
**Coverage Target**: All major UI states

#### Current Status ✅
- **Location**: `e2e/chat-interface-visual.spec.ts`
- **Stories**: `apps/storybook/stories/chat-interface.stories.tsx`
- **Command**: `npm run test:visual`
- **Status**: **IMPLEMENTED** - Chat interface visual regression tests

#### Implementation Details
- **Storybook Integration**: Stories capture component states (Empty, Loading, Streaming, Error, Happy Path)
- **Playwright Screenshots**: Automated visual comparison against baselines
- **Responsive Testing**: Mobile, tablet, desktop viewports
- **Accessibility Verification**: Keyboard navigation and ARIA attributes

## Coverage Requirements

### CI Enforcement ✅
Our CI pipeline enforces quality gates:

```yaml
# Minimum coverage thresholds
functions: 90%
lines: 80% 
statements: 80%
branches: 70%
```

### Skipped Test Detection ✅
CI fails if any tests are skipped:
- Checks JSON test output for skipped tests
- Scans source code for `.skip` patterns
- Prevents regression of test quality

## Test Organization

### File Structure
```
__tests__/
  unit/                          # Unit tests
    *.unit.test.ts
  integration/                   # Integration tests  
    *.integration.test.ts
e2e/                            # End-to-end tests
  *.spec.ts
apps/storybook/stories/         # Visual regression stories
  *.stories.tsx
```

### Naming Conventions
- Unit tests: `ComponentName.unit.test.tsx`
- Integration tests: `feature-name.integration.test.ts`
- E2E tests: `workflow-name.spec.ts`
- Stories: `component-name.stories.tsx`

## Quality Gates

### Pre-Commit
- Linting and type checking
- Unit test execution
- Coverage validation

### CI Pipeline ✅
1. **Fast Fail**: Lint and type check
2. **Unit Tests**: With coverage enforcement
3. **Skipped Test Detection**: Ensure all tests run
4. **Visual Tests**: Storybook + Playwright screenshots  
5. **Critical E2E**: Business-critical flows only

### Pre-Release
- Full test suite execution
- Performance regression testing
- Security compliance validation

## Current Test Metrics

| Test Type | Count | Coverage | Status |
|-----------|-------|----------|---------|
| Unit | 163 total | 8.15% overall | 🟡 Needs improvement |
| Integration | ~20 | API endpoints | ✅ Basic coverage |
| E2E Critical | ~15 | Core flows | ✅ Comprehensive |
| Visual | 8 states | Chat interface | ✅ **IMPLEMENTED** |

## Implementation Guidelines

### Writing Effective Tests

#### Unit Tests
```typescript
// Good: Tests single behavior with descriptive name
test('disables send button when input is empty', async () => {
  render(<ChatInterface />);
  const sendButton = screen.getByTestId('send-button');
  expect(sendButton).toBeDisabled();
});

// Bad: Tests multiple behaviors
test('chat interface works', async () => {
  // Tests upload, input, send, receive...
});
```

#### Integration Tests
```typescript
// Good: Tests real API integration
test('POST /api/chat creates conversation with valid auth', async () => {
  const response = await request(app)
    .post('/api/chat')
    .set('Authorization', validToken)
    .send({ messages: validMessages });
  
  expect(response.status).toBe(200);
  expect(response.body.conversationId).toBeDefined();
});
```

#### Visual Tests
```typescript
// Good: Captures specific UI state
test('streaming state matches baseline', async ({ page }) => {
  await page.goto('http://localhost:6006/iframe.html?id=chat-interface--streaming');
  const component = page.locator('[data-testid="chat-interface"]');
  await expect(component).toHaveScreenshot('chat-streaming.png');
});
```

## Future Improvements

### Immediate (Next Sprint)
1. **Increase unit test coverage** from 8.15% to 50%+
2. **Fix failing unit tests** (39 currently failing)
3. **Add integration test coverage** for document processing
4. **Expand visual tests** to other components

### Medium Term (Next Quarter)
1. **Performance testing** integration
2. **Mobile E2E testing** on real devices
3. **Accessibility automation** with axe-core
4. **Cross-browser visual testing**

### Long Term (Next 6 Months)
1. **Property-based testing** for complex algorithms
2. **Contract testing** for API consumers
3. **Chaos engineering** for resilience testing
4. **Mutation testing** for test quality validation

## Troubleshooting

### Common Issues

#### Test Flakiness
- Use `waitFor()` for async operations
- Avoid hardcoded timeouts
- Mock external dependencies properly

#### Coverage Gaps
- Focus on business logic first
- Add tests for bug fixes
- Use coverage reports to identify gaps

#### CI Failures
- Check for environment-specific issues
- Verify mock configurations
- Ensure deterministic test data

## References

- [Testing Library Best Practices](https://testing-library.com/docs/guiding-principles)
- [Playwright Visual Testing](https://playwright.dev/docs/test-visual-comparisons)
- [Vitest Configuration](https://vitest.dev/config/)
- [Storybook Test Runner](https://storybook.js.org/docs/test-runner)
