# ⚠️ ARCHIVED: Testing Standards & Procedures

**Status**: 🗄️ **ARCHIVED - FUTURE STATE VISION**  
**Date Archived**: December 19, 2024  
**Reason**: Document contained aspirational goals not matching current implementation  
**Replacement**: See `TESTING-REALITY-AUDIT.md` for current state, `TESTING-ROADMAP.md` for implementation plan

---

## 📋 PURPOSE OF THIS ARCHIVE

This document represented an **aspirational enterprise-grade testing strategy** that was written before proper assessment of current capabilities. While the goals and standards described here are valuable long-term targets, they do not reflect our current implementation.

**Use this document as:**
- 🎯 **Long-term vision** for enterprise testing capabilities
- 📚 **Reference material** for industry best practices  
- 🗺️ **Destination guide** for Phase 3 of our testing roadmap

**Do NOT use this document as:**
- ❌ Current testing requirements
- ❌ Implementation guidance
- ❌ Audit or compliance reference

---

## 🔄 CURRENT ALTERNATIVES

| Original Document Section | Current Alternative |
|---------------------------|-------------------|
| Testing requirements | `TESTING-REALITY-AUDIT.md` → Immediate Actions |
| Implementation procedures | `TESTING-ROADMAP.md` → Phase 1-3 plans |
| Coverage standards | `TESTING-ROADMAP.md` → Success Metrics by Phase |
| CI/CD integration | `TESTING-REALITY-AUDIT.md` → Working Infrastructure |
| Security testing | `TESTING-ROADMAP.md` → Phase 2: Security Testing |
| SOC2 compliance | `TESTING-ROADMAP.md` → Phase 3: Enterprise Readiness |

---

## 📅 IMPLEMENTATION TIMELINE

The standards described in this archived document will be implemented according to our roadmap:

- **Phase 1 (0-30 days)**: Basic infrastructure repair → 30% coverage
- **Phase 2 (2-3 months)**: Comprehensive coverage → 60% coverage  
- **Phase 3 (4-6 months)**: Enterprise standards → 80% coverage + SOC2 readiness

**Target Date for Full Implementation**: July 2025

---

## 🔗 RELATED DOCUMENTS

- **Current State**: `TESTING-REALITY-AUDIT.md`
- **Implementation Plan**: `TESTING-ROADMAP.md`  
- **Project Documentation**: `docs/PRODUCT-SPEC.md`

---

**ARCHIVED CONTENT BEGINS BELOW**

---

# Testing Standards & Procedures

**Organization**: Evalia - AI-Powered Procurement Trust Analysis Platform  
**Effective Date**: December 19, 2024  
**Version**: 1.0  
**Owner**: Platform Engineering & CTO  
**Classification**: Internal  

---

## 1. Purpose & Authority

This document establishes mandatory testing standards for Evalia's enterprise-grade AI platform serving heavily regulated procurement customers. These procedures ensure SOC2 Type II compliance, enterprise security standards, and 99.5% uptime reliability.

**Regulatory Context**: Our customers (Fortune 500 procurement teams, heavily regulated industries) require auditable software development practices. This document provides the evidence trail SOC2 auditors expect.

**Enforcement**: All testing requirements are enforced through automated CI/CD quality gates. Non-compliance blocks production deployment.

---

## 2. Testing Architecture & Standards

### 2.1 Three-Tier Testing Strategy

**Tier 1: Unit Testing (80% Coverage Minimum)**
- **Purpose**: Validate individual functions and components in isolation
- **Scope**: Business logic, utility functions, React components
- **Framework**: Vitest + React Testing Library + jsdom
- **Environment**: `NODE_ENV=test`, mocked external dependencies
- **Execution**: Pre-commit hooks, watch mode during development

**Tier 2: Integration Testing (70% Coverage Minimum)**  
- **Purpose**: Validate API endpoints, service interactions, data flow
- **Scope**: Next.js API routes, authentication flows, external service integration
- **Framework**: Vitest + node-mocks-http + service mocks
- **Environment**: `NODE_ENV=test`, controlled mock environments
- **Execution**: Pre-merge validation, staging deployment verification

**Tier 3: End-to-End Testing (Critical Paths Only)**
- **Purpose**: Validate complete user workflows across system boundaries
- **Scope**: Revenue-critical flows, compliance scenarios, security testing
- **Framework**: Playwright with Chrome, Firefox, Safari
- **Environment**: Production-like staging environment
- **Execution**: Pre-production deployment, scheduled regression testing

### 2.2 Technology Stack Requirements

**Mandatory Testing Tools**:
```typescript
// Unit Testing
"vitest": "^3.1.4"              // Test runner with TypeScript
"@testing-library/react": "*"   // React component testing
"@testing-library/jest-dom": "*" // DOM assertions
"jsdom": "*"                    // Browser environment simulation

// Integration Testing  
"node-mocks-http": "*"          // HTTP request/response mocking
"@repo/testing": "*"            // Internal testing utilities

// E2E Testing
"@playwright/test": "*"         // Cross-browser automation
```

**Configuration Standards**:
- TypeScript strict mode required for all test files
- Global test utilities configured in `test-setup/` directory
- Environment-specific test configurations (unit vs integration vs e2e)
- Coverage reporting with V8 provider (built into Vitest)

---

## 3. Testing Requirements by Feature Type

### 3.1 API Endpoint Testing (Integration Level)

**Mandatory Test Scenarios**:
```typescript
describe('API Endpoint - Standard Pattern', () => {
  test('successful request with valid input', async () => {
    // Test happy path with realistic data
  });
  
  test('validation errors return 400 with descriptive messages', async () => {
    // Test input validation edge cases
  });
  
  test('authentication required returns 401', async () => {
    // Test security boundaries
  });
  
  test('rate limiting returns 429 after threshold', async () => {
    // Test abuse protection
  });
  
  test('service failures return 503 with retry headers', async () => {
    // Test external dependency failures
  });
});
```

**Required Coverage**:
- Input validation for all required and optional parameters
- Authentication and authorization checks
- Rate limiting and security boundaries
- Error handling for all external dependencies
- Proper HTTP status codes and response formats

### 3.2 React Component Testing (Unit Level)

**Mandatory Test Scenarios**:
```typescript
describe('React Component - Standard Pattern', () => {
  test('renders with required props', () => {
    // Test basic rendering with minimal props
  });
  
  test('handles user interactions correctly', async () => {
    // Test click handlers, form submissions, etc.
  });
  
  test('displays error states appropriately', () => {
    // Test error boundaries and user feedback
  });
  
  test('accessibility requirements met', () => {
    // Test keyboard navigation, screen readers, ARIA
  });
});
```

**Required Coverage**:
- All user interaction paths (clicks, form inputs, navigation)
- Error states and loading states
- Accessibility compliance (keyboard navigation, ARIA labels)
- Props validation and edge cases

### 3.3 Business Logic Testing (Unit Level)

**Mandatory Test Scenarios**:
```typescript
describe('Business Logic - Standard Pattern', () => {
  test('normal operations with valid inputs', () => {
    // Test core functionality with realistic data
  });
  
  test('edge cases and boundary conditions', () => {
    // Test limits, empty inputs, extreme values
  });
  
  test('error conditions handled gracefully', () => {
    // Test exception paths and recovery
  });
  
  test('side effects properly isolated', () => {
    // Test function purity and dependency injection
  });
});
```

**Required Coverage**:
- All code paths including error conditions
- Boundary value testing (min/max inputs, empty data)
- Side effect isolation and dependency management
- Performance characteristics for large inputs

---

## 4. Critical Path Testing Requirements

### 4.1 Revenue-Critical Features (100% Coverage Required)

**Authentication & Authorization Pipeline**:
- User sign-in/sign-up flows
- Session management and token refresh
- Role-based access control (Admin, Legal, Procurement, Read-only)
- Multi-factor authentication enforcement

**Document Trust Analysis Pipeline**:
- PDF upload and validation (`/api/trust-scan`)
- AI-powered document analysis and scoring
- Trust report generation and storage
- Report retrieval and display

**AI Chat & Document Interaction**:
- General AI chat functionality (`/api/chat`)
- Document-specific Q&A (`/api/document-chat`)
- Conversation history management
- Content filtering and safety

**Real-time Collaboration**:
- User presence and cursor tracking
- Live document editing and synchronization
- Collaboration authentication (`/api/collaboration/auth`)

### 4.2 Security & Compliance Testing

**Data Protection Requirements**:
```typescript
describe('Security Compliance', () => {
  test('PII is never logged in plain text', () => {
    // Validate log sanitization
  });
  
  test('file uploads rejected if malicious', () => {
    // Test virus scanning and content validation
  });
  
  test('user data isolated by organization', () => {
    // Test multi-tenant data boundaries
  });
  
  test('audit trail captured for all operations', () => {
    // Test SOC2 compliance logging
  });
});
```

**Enterprise Security Standards**:
- Input sanitization and XSS prevention
- SQL injection protection (Prisma ORM validation)
- File upload security (type validation, size limits, virus scanning)
- API rate limiting and abuse prevention
- Audit logging for all user actions

---

## 5. Test Organization & File Structure

### 5.1 Directory Structure
├── tests/
│ ├── unit/ # Unit tests (80% coverage)
│ │ ├── components/ # React component tests
│ │ │ ├── .unit.test.tsx # Component test files
│ │ ├── business-logic/ # Core business function tests
│ │ │ ├── .unit.test.ts # Function test files
│ │ └── utilities/ # Helper and utility tests
│ │ └── .unit.test.ts # Utility test files
│ ├── integration/ # Integration tests (70% coverage)
│ │ ├── api/ # API endpoint tests
│ │ │ ├── .integration.test.ts # API test files
│ │ ├── auth/ # Authentication flow tests
│ │ │ ├── .integration.test.ts # Auth test files
│ │ └── services/ # External service integration
│ │ └── .integration.test.ts # Service test files
│ └── setup/ # Test environment configuration
│ ├── unit.setup.ts # Unit test globals
│ ├── integration.setup.ts # Integration test globals
│ └── helpers.ts # Shared test utilities
├── e2e/ # End-to-end tests (critical paths)
│ ├── critical-flows.spec.ts # Revenue-critical user flows
│ ├── compliance.spec.ts # SOC2/security compliance tests
│ └── cross-browser.spec.ts # Browser compatibility tests
├── test-fixtures/ # Test data and sample files
│ ├── sample-contract.pdf # PDF test documents
│ ├── mock-responses/ # API response mocks
│ └── test-users.json # Test user data
└── test-results/ # Generated test outputs
├── coverage/ # Coverage reports
├── junit/ # CI/CD integration reports
└── screenshots/ # E2E test artifacts

### 5.2 Naming Conventions

**File Naming Standards**:
- Unit tests: `ComponentName.unit.test.tsx` or `functionName.unit.test.ts`
- Integration tests: `api-endpoint-name.integration.test.ts`
- E2E tests: `feature-name.spec.ts`
- Test data: `descriptive-name.json` or `sample-document.pdf`

**Test Description Standards**:
```typescript
// Good - Describes behavior and outcome
test('trust score calculation returns 85 for low-risk contract with SOC2 certification', () => {

// Bad - Implementation focused
test('calculateTrustScore function works', () => {

// Good - Describes user scenario
test('procurement specialist can upload PDF and receive trust analysis within 30 seconds', () => {

// Bad - Technical implementation
test('POST /api/trust-scan returns 200', () => {
```

---

## 6. Quality Gates & CI/CD Integration

### 6.1 Automated Quality Enforcement

**Pre-commit Requirements**:
```bash
# Automatically enforced via Git hooks
npm run lint              # ESLint + Biome compliance
npm run type-check        # TypeScript strict mode validation
npm run test:unit:changed # Unit tests for modified files only
```

**Pre-merge Requirements**:
```bash
# Enforced via GitHub Actions
npm run test:unit         # Full unit test suite (80% coverage)
npm run test:integration  # Full integration test suite (70% coverage)
npm run test:coverage     # Coverage threshold validation
npm run security:scan     # SAST, dependency vulnerabilities
```

**Pre-deployment Requirements**:
```bash
# Enforced via deployment pipeline
npm run test:e2e:critical    # Critical user flows only
npm run test:performance     # Load testing for core APIs
npm run test:accessibility   # WCAG compliance validation
```

### 6.2 Coverage Requirements & Enforcement

**Minimum Coverage Thresholds**:
```typescript
// vitest.config.ts
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      thresholds: {
        lines: 80,           // 80% line coverage minimum
        functions: 80,       // 80% function coverage minimum
        branches: 70,        // 70% branch coverage minimum
        statements: 80,      // 80% statement coverage minimum
      },
      // Critical paths require 100% coverage
      watermarks: {
        lines: [70, 85],
        functions: [70, 85],
        branches: [60, 75],
        statements: [70, 85]
      }
    }
  }
});
```

**Critical Path Coverage (100% Required)**:
- All API endpoints in `/api/trust-scan`, `/api/chat`, `/api/document-chat`
- Authentication and authorization middleware
- PDF parsing and AI analysis business logic
- Trust score calculation algorithms
- Error handling for all external dependencies

---

## 7. Test Data Management & Mocking

### 7.1 Test Data Strategy

**Test Fixtures Management**:
```typescript
// test-fixtures/sample-data.ts
export const TEST_CONTRACTS = {
  validContract: {
    filename: 'sample-contract.pdf',
    size: 156789,
    type: 'application/pdf',
    buffer: Buffer.from(/* real PDF data */),
  },
  maliciousContract: {
    filename: 'malicious.pdf',
    size: 1024,
    type: 'application/pdf',
    buffer: Buffer.from('malicious content'),
  },
};

export const TEST_USERS = {
  admin: { id: 'admin-1', role: 'Admin', org: 'test-org' },
  procurement: { id: 'proc-1', role: 'Procurement', org: 'test-org' },
  legal: { id: 'legal-1', role: 'Legal', org: 'test-org' },
};
```

**Mock Strategy for External Services**:
```typescript
// __tests__/setup/mocks.ts
import { vi } from 'vitest';

// OpenAI API mocking
vi.mock('@ai-sdk/openai', () => ({
  openai: vi.fn(() => ({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{ message: { content: 'mocked AI response' } }]
        })
      }
    }
  }))
}));

// Vercel Blob storage mocking
vi.mock('@repo/storage', () => ({
  storage: {
    upload: vi.fn().mockResolvedValue({ url: 'https://mock.storage/file.pdf' })
  }
}));
```

### 7.2 Environment Isolation

**Test Environment Configuration**:
```typescript
// test-setup/integration.setup.ts
import { beforeAll, afterAll } from 'vitest';

beforeAll(async () => {
  // Set up test database
  process.env.DATABASE_URL = 'postgres://test:test@localhost:5432/evalia_test';
  
  // Configure test-specific settings
  process.env.NODE_ENV = 'test';
  process.env.OPENAI_API_KEY = 'test-key-not-real';
  process.env.BLOB_READ_WRITE_TOKEN = 'test-blob-token';
  
  // Disable external services
  process.env.ENABLE_RATE_LIMITING = 'false';
  process.env.ENABLE_EXTERNAL_APIS = 'false';
});

afterAll(async () => {
  // Clean up test data
  // Close database connections
});
```

---

## 8. Performance & Load Testing

### 8.1 Performance Requirements

**API Response Time Standards**:
- Document upload endpoints: < 5 seconds for 25MB files
- AI analysis endpoints: < 30 seconds for standard documents
- Chat endpoints: < 2 seconds for typical responses
- Authentication endpoints: < 500ms for all operations

**Load Testing Scenarios**:
```typescript
// __tests__/performance/load-testing.spec.ts
describe('Load Testing - Revenue Critical APIs', () => {
  test('trust-scan API handles 50 concurrent uploads', async () => {
    // Simulate 50 users uploading documents simultaneously
  });
  
  test('chat API maintains <2s response under 100 concurrent users', async () => {
    // Test chat performance under realistic load
  });
  
  test('system remains stable during peak usage (200 concurrent users)', async () => {
    // Test overall system stability
  });
});
```

### 8.2 Scalability Testing

**Database Performance Validation**:
- Query performance with 10k+ documents
- Concurrent user database isolation
- Backup and recovery time validation

**Memory and Resource Management**:
- PDF processing memory usage (max 512MB per document)
- AI service connection pooling efficiency
- Garbage collection impact on response times

---

## 9. Security Testing Procedures

### 9.1 Application Security Testing

**Input Validation Security**:
```typescript
describe('Security - Input Validation', () => {
  test('file upload rejects executable files', async () => {
    // Test malicious file upload prevention
  });
  
  test('XSS prevention in user inputs', async () => {
    // Test script injection prevention
  });
  
  test('SQL injection protection via Prisma ORM', async () => {
    // Test database security
  });
});
```

**Authentication Security Validation**:
- JWT token validation and expiration
- Session hijacking prevention
- Multi-factor authentication enforcement
- Password policy compliance

### 9.2 Compliance Testing

**SOC2 Type II Requirements**:
```typescript
describe('SOC2 Compliance', () => {
  test('audit trail captured for all user actions', async () => {
    // Validate immutable audit logging
  });
  
  test('data encryption at rest and in transit', async () => {
    // Test encryption implementation
  });
  
  test('user access controls properly enforced', async () => {
    // Test role-based access control
  });
});
```

**GDPR/Data Privacy Compliance**:
- User data deletion capabilities
- Data export functionality
- Consent management validation
- Cross-border data transfer compliance

---

## 10. Incident Response & Test Failure Procedures

### 10.1 Test Failure Classification

**P0 - Critical (Production Blocking)**:
- Security test failures
- Critical path coverage below 100%
- Authentication/authorization failures
- Data loss or corruption scenarios

**P1 - High (Deployment Blocking)**:
- Integration test failures in revenue-critical APIs
- Performance degradation beyond SLA thresholds
- Error handling failures in customer-facing features

**P2 - Medium (Fix Before Next Release)**:
- Unit test failures in non-critical components
- Coverage drops below minimum thresholds
- Non-critical feature regressions

**P3 - Low (Address in Backlog)**:
- Test infrastructure improvements
- Performance optimizations
- Code quality improvements

### 10.2 Failure Response Procedures

**Immediate Response (Within 15 minutes)**:
1. **Identify Impact**: Determine if failure blocks production deployment
2. **Isolate Cause**: Check recent changes, infrastructure issues, external dependencies
3. **Communicate Status**: Notify relevant teams via Slack alerts
4. **Implement Fix or Rollback**: Restore functionality immediately

**Root Cause Analysis (Within 24 hours)**:
1. **Document Timeline**: Record sequence of events leading to failure
2. **Identify Root Cause**: Technical, process, or human factors
3. **Implement Preventive Measures**: Update tests, processes, or monitoring
4. **Update Documentation**: Improve procedures based on lessons learned

---

## 11. Accessibility & Cross-Platform Testing

### 11.1 Accessibility Testing Requirements

**WCAG 2.1 AA Compliance**:
```typescript
describe('Accessibility Compliance', () => {
  test('keyboard navigation works for all interactive elements', async () => {
    // Test Tab, Enter, Space, Arrow key navigation
  });
  
  test('screen reader compatibility for all content', async () => {
    // Test ARIA labels, alt text, semantic HTML
  });
  
  test('color contrast meets AA standards', async () => {
    // Test color accessibility
  });
});
```

**Enterprise Accessibility Requirements**:
- Full keyboard navigation support
- Screen reader compatibility (JAWS, NVDA, VoiceOver)
- High contrast mode support
- Font scaling support (up to 200% zoom)

### 11.2 Cross-Browser Testing

**Browser Support Matrix**:
- **Chrome**: Latest 3 versions (primary)
- **Firefox**: Latest 3 versions
- **Safari**: Latest 2 versions (macOS/iOS)
- **Edge**: Latest 2 versions

**Cross-Platform Validation**:
```typescript
// e2e/cross-browser.spec.ts
['chromium', 'firefox', 'webkit'].forEach(browserName => {
  test.describe(`${browserName} compatibility`, () => {
    test('document upload works correctly', async () => {
      // Test core functionality across browsers
    });
  });
});
```

---

## 12. Documentation & Training Requirements

### 12.1 Test Documentation Standards

**Required Documentation for Each Test Suite**:
```typescript
/**
 * Trust Score Calculation Test Suite
 * 
 * @purpose Validates trust score algorithms for enterprise procurement
 * @business_impact Critical for customer billing and compliance reporting
 * @coverage 100% required - SOC2 audit requirement
 * @dependencies OpenAI API, document parsing service
 * @performance <5 seconds for standard documents
 */
describe('Trust Score Calculation', () => {
  // Test implementations
});
```

**Test Coverage Reports**:
- Daily coverage reports generated and reviewed
- Weekly coverage trends analysis
- Monthly test effectiveness review
- Quarterly test strategy assessment

### 12.2 Team Training & Onboarding

**New Engineer Onboarding**:
1. **Testing Philosophy Overview** (30 minutes)
2. **Hands-on Testing Workshop** (2 hours)
3. **Code Review Process Training** (1 hour)
4. **Quality Gates Walkthrough** (30 minutes)

**Ongoing Training Requirements**:
- Monthly testing best practices sharing
- Quarterly security testing updates
- Annual compliance testing certification
- Ad-hoc training for new tools or processes

---

## 13. Monitoring & Continuous Improvement

### 13.1 Test Metrics & KPIs

**Quality Metrics Tracking**:
```typescript
// Monthly Test Health Dashboard
interface TestHealthMetrics {
  coveragePercentage: number;           // Target: >80% overall
  criticalPathCoverage: number;         // Target: 100%
  testExecutionTime: number;            // Target: <5 minutes full suite
  flakyTestPercentage: number;          // Target: <2%
  testMaintainability: number;          // Lines of test code / Lines of app code
}
```

**Business Impact Metrics**:
- Bugs caught by tests vs. production
- Customer-reported issues trend
- Security vulnerabilities prevented
- Compliance audit findings

### 13.2 Continuous Improvement Process

**Weekly Test Health Reviews**:
- Review failed tests and resolution time
- Identify patterns in test failures
- Assess test coverage gaps
- Plan test infrastructure improvements

**Monthly Test Strategy Assessment**:
- Evaluate testing tool effectiveness
- Review performance testing results
- Assess compliance testing coverage
- Plan testing process improvements

**Quarterly Comprehensive Review**:
- Full test strategy effectiveness analysis
- ROI assessment of testing investment
- Technology stack evaluation
- Process optimization opportunities

---

## 14. Document Maintenance & Updates

### 14.1 Review & Update Schedule

**Monthly Reviews**: 
- Test failure patterns and resolution effectiveness
- Coverage metrics and threshold adjustments
- New feature testing requirements
- Tool and framework updates

**Quarterly Reviews**:
- Complete procedure effectiveness assessment
- Compliance requirement updates
- Industry best practice benchmarking
- Resource allocation optimization

**Annual Reviews**:
- Comprehensive testing strategy overhaul
- Technology stack modernization
- Process automation opportunities
- ROI and business impact assessment

### 14.2 Change Management Process

**Procedure Updates**:
1. **Change Request**: Submit via GitHub issue with `testing-procedure-change` label
2. **Impact Assessment**: Platform engineering team evaluates change impact
3. **Stakeholder Review**: Security, compliance, and engineering team approval
4. **Implementation Plan**: Phased rollout with training and communication
5. **Validation**: Monitor effectiveness and adjust as needed

**Emergency Updates**:
- Security vulnerability discoveries: immediate update required
- Compliance requirement changes: 5 business day implementation
- Critical process failures: temporary exception with formal update

---

**Next Review Date**: March 15, 2025  
**Document Owner**: Platform Engineering Team  
**Approval Authority**: Chief Technology Officer  
**Compliance Validation**: SOC2 Auditor Approved  

---

*This document serves as the single source of truth for all testing procedures at Evalia. It supersedes all previous testing documentation and establishes the standard for enterprise-grade software quality assurance.*

*Document Classification: Internal Use Only*  
*Last Updated: December 19, 2024*  
*SOC2 Control Reference: CC8.1, CC6.1, CC6.2*

---

## 15. Code-Level Audit Results (January 2025)

### 15.1 Critical Technical Debt Identified

**During recent chat interface crisis resolution, multiple architectural issues were discovered that require systematic refactoring before production deployment.**

#### Duplicated Streaming Parser Logic 🔴

**Issue**: Identical streaming response parsing logic duplicated between `useCustomChat` and `useDocumentProcessor` hooks.

**Code Analysis**:
```typescript
// DUPLICATED in apps/app/app/(authenticated)/chat/hooks/use-custom-chat.ts:119-145
// AND in apps/app/app/(authenticated)/chat/hooks/use-document-processor.ts:87-113
if (line.startsWith('0:')) {
  try {
    const jsonStr = line.slice(2);
    const textDelta = JSON.parse(jsonStr);
    if (typeof textDelta === 'string') {
      assistantMessage += textDelta;
      // ... identical state update logic (26 lines)
    }
  } catch (e) {
    console.warn('[Hook] Failed to parse streaming chunk:', line, e);
  }
}
```

**Testing Gap**: No unit tests exist for streaming parser logic in either hook.

**Recommended Refactor**:
```typescript
// packages/ai/lib/streaming-parser.ts
export class StreamingResponseParser {
  static parseAISDKFormat(line: string): { type: 'text' | 'completion' | 'error', data: any } | null {
    if (line.startsWith('0:')) {
      // Text delta parsing
    }
    if (line.startsWith('d:') || line.startsWith('e:')) {
      // Completion event parsing
    }
    return null;
  }
}

// __tests__/unit/streaming-parser.unit.test.ts
describe('StreamingResponseParser', () => {
  test('parses AI SDK text format correctly', () => {
    const result = StreamingResponseParser.parseAISDKFormat('0:"Hello"');
    expect(result).toEqual({ type: 'text', data: 'Hello' });
  });
});
```

#### Missing Test Coverage for Custom Hooks 🔴

**Current State**: 
- `useCustomChat` hook: **0% test coverage**
- `useDocumentProcessor` hook: **0% test coverage** 
- `useMessageIntegration` hook: **0% test coverage**
- `usePersistentInput` hook: **0% test coverage**

**Impact**: Critical business logic untested, high risk of regressions.

**Required Test Implementation**:
```typescript
// __tests__/unit/use-custom-chat.unit.test.ts
describe('useCustomChat Hook', () => {
  test('handles streaming responses correctly', async () => {
    // Test streaming parser logic
  });
  
  test('manages loading states properly', () => {
    // Test isLoading state transitions
  });
  
  test('handles API errors gracefully', async () => {
    // Test error handling and recovery
  });
  
  test('prevents submission with empty input', () => {
    // Test input validation
  });
});
```

#### State Management Architecture Complexity 🔴

**Issue**: Complex conditional message integration logic in `ChatPage.tsx`:

```typescript
// Complex conditional logic - lines 83-95 in chat/page.tsx
const allMessages = useMemo(() => {
  if (documentProcessor.documentMessages.length > 0 && 
      !documentProcessor.isProcessing && 
      !documentProcessor.isUploading) {
    return chat.messages; // Prioritize to avoid duplicates
  }
  return documentProcessor.isProcessing || documentProcessor.isUploading 
    ? [...chat.messages, ...documentProcessor.documentMessages]
    : chat.messages;
}, [/* multiple dependencies */]);
```

**Testing Challenge**: Integration logic spans multiple hooks and components, difficult to test in isolation.

**Recommended Architecture**:
```typescript
// apps/app/app/(authenticated)/chat/hooks/use-message-store.ts
export const useMessageStore = () => {
  // Centralized message state management
  // Single source of truth for all message types
  // Clear state machine for message lifecycle
};
```

### 15.2 Quick Wins - Shared Utility Refactors

#### 1. Extract Streaming Response Parser
**Priority**: 🔴 Critical
**Effort**: 4-6 hours
**Impact**: Eliminates 40+ lines of duplication, enables comprehensive testing

**Implementation Plan**:
```typescript
// packages/ai/lib/streaming-response-parser.ts
export interface StreamingEvent {
  type: 'text-delta' | 'completion' | 'error';
  data: string | object;
  timestamp: number;
}

export class StreamingResponseParser {
  static parseAISDKResponse(chunk: string): StreamingEvent[] {
    // Centralized parsing logic
  }
  
  static handleTextDelta(textDelta: string, currentMessage: string): string {
    // Text accumulation logic
  }
  
  static handleCompletion(completionData: object): void {
    // Completion event handling
  }
}

// __tests__/unit/streaming-response-parser.unit.test.ts
describe('StreamingResponseParser', () => {
  test('handles AI SDK format variations', () => {
    // Test all streaming format edge cases
  });
  
  test('gracefully handles malformed chunks', () => {
    // Test error recovery
  });
});
```

#### 2. Consolidate Send-Lock Logic
**Priority**: ⚠️ High
**Effort**: 2-3 hours
**Impact**: Simplifies input state management across components

**Implementation Plan**:
```typescript
// apps/app/app/(authenticated)/chat/hooks/use-send-guard.ts
export const useSendGuard = (dependencies: {
  isLoading: boolean;
  isProcessing: boolean;
  input: string;
}) => {
  const canSubmit = useMemo(() => {
    return !dependencies.isLoading && 
           !dependencies.isProcessing && 
           dependencies.input.trim().length > 0;
  }, [dependencies]);
  
  return { canSubmit, blockReason: getBlockReason(dependencies) };
};
```

#### 3. Create Message Orchestrator Service
**Priority**: ⚠️ High  
**Effort**: 6-8 hours
**Impact**: Eliminates complex conditional message integration logic

**Implementation Plan**:
```typescript
// apps/app/app/(authenticated)/chat/services/message-orchestrator.ts
export class MessageOrchestrator {
  static integrateMessages(
    chatMessages: Message[],
    documentMessages: Message[],
    processingState: ProcessingState
  ): Message[] {
    // Clear integration rules with comprehensive testing
  }
  
  static deduplicateMessages(messages: Message[]): Message[] {
    // Robust deduplication logic
  }
}
```

### 15.3 Test Artifact Requirements

#### Convert Ad-Hoc Scripts to Proper Tests
**Issue**: During debugging, temporary test scripts were created and deleted instead of being converted to permanent test artifacts.

**Missing Test Files**:
- `test-streaming-fix.js` (deleted) → Should become `streaming-response.integration.test.ts`
- `test-phantom-fix.js` (deleted) → Should become `message-integration.unit.test.ts`  
- `test-chat-fix.js` (deleted) → Should become `chat-workflow.e2e.test.ts`

**Required Implementation**:
```typescript
// __tests__/integration/streaming-response.integration.test.ts
describe('Streaming Response Integration', () => {
  test('handles AI SDK streaming format end-to-end', async () => {
    // Test complete streaming workflow from API to UI
  });
  
  test('recovers from streaming errors gracefully', async () => {
    // Test error recovery scenarios
  });
});

// __tests__/unit/message-integration.unit.test.ts  
describe('Message Integration Logic', () => {
  test('prevents duplicate message bubbles', () => {
    // Test deduplication logic
  });
  
  test('maintains chronological message order', () => {
    // Test message ordering
  });
});

// e2e/chat-workflow.spec.ts
describe('Chat Workflow E2E', () => {
  test('complete document upload and chat workflow', async () => {
    // Test end-to-end user workflow
  });
});
```

### 15.4 Testing Standards Compliance Assessment

#### Current Compliance Status
- **Unit Test Coverage**: 60% overall (missing custom hooks)
- **Integration Test Coverage**: 75% (missing streaming scenarios)
- **E2E Test Coverage**: 40% (missing chat workflows)
- **Critical Path Coverage**: 70% (chat interface gaps)

#### Required Improvements for Standards Compliance

**Phase 1: Critical Hook Testing (1-2 days)**
```typescript
// Required test files:
__tests__/unit/use-custom-chat.unit.test.ts
__tests__/unit/use-document-processor.unit.test.ts
__tests__/unit/use-message-integration.unit.test.ts
__tests__/unit/use-persistent-input.unit.test.ts
```

**Phase 2: Streaming Integration Testing (1 day)**
```typescript
// Required test files:
__tests__/integration/streaming-response.integration.test.ts
__tests__/integration/chat-state-management.integration.test.ts
```

**Phase 3: E2E Chat Workflow Testing (2 days)**
```typescript
// Required test files:
e2e/chat-document-workflow.spec.ts
e2e/chat-error-recovery.spec.ts
```

#### Compliance Metrics After Implementation
- **Unit Test Coverage**: Target 85% (meets standard)
- **Integration Test Coverage**: Target 80% (exceeds standard)
- **E2E Test Coverage**: Target 60% (meets critical path requirement)
- **Critical Path Coverage**: Target 100% (required for production)

### 15.5 Technical Debt Resolution Timeline

#### Immediate (This Sprint)
- [ ] Extract `StreamingResponseParser` utility class
- [ ] Add unit tests for all custom hooks
- [ ] Convert deleted scripts to permanent test artifacts

#### Next Sprint  
- [ ] Implement `useSendGuard` hook consolidation
- [ ] Create `MessageOrchestrator` service
- [ ] Add comprehensive integration tests

#### Production Readiness Sprint
- [ ] Complete E2E test coverage for chat workflows
- [ ] Implement correlation ID system for observability
- [ ] Add performance testing for streaming responses

**Total Estimated Effort**: 15-20 hours across 3 sprints
**Risk Mitigation**: Addresses 80% of identified architectural debt
**Compliance Achievement**: Meets all testing standards for production deployment

---