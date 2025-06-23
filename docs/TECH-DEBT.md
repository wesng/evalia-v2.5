# Technical and Architectural Debt Register

This document tracks conscious technical and architectural trade-offs made for the sake of speed or to meet specific short-term goals. Each entry should be reviewed at the specified milestone.

---
## 🚨 OUTSTANDING CRITICAL DEBTS

### 1. AI Service Reliability Issues
**Severity:** 🟠 **High** - Production stability risk

- **What:** AI service has multiple reliability issues
- **Current Problems:**
  - No retry mechanisms for OpenAI API failures
  - Hardcoded prompt engineering without versioning
  - No input validation for AI responses
  - Error handling inconsistencies
- **Immediate Impact:** Unpredictable behavior in production, potential service degradation
- **Resolution Path:**
  1. Implement retry mechanisms with exponential backoff
  2. Add comprehensive input/output validation
  3. Create versioned prompt templates
  4. Add monitoring and alerting for AI service health
  5. Implement graceful degradation strategies
- **Revisit Milestone:** Before production deployment

---

## 🟡 MEDIUM-PRIORITY DEBTS

### 2. Build System Type Checking Issues
**Severity:** 🟡 **Medium** - Development workflow

- **What:** TypeScript build failing on unrelated components
- **Current Problems:**
  - trust-report/[reportId]/page.tsx has Next.js 15 async params type error
  - Build fails preventing proper validation of changes
  - Development workflow interrupted by unrelated type issues
- **Immediate Impact:** Cannot verify production builds, slows development
- **Resolution Path:**
  1. Fix Next.js 15 async params compatibility
  2. Isolate type checking to modified components
  3. Add pre-commit hooks for type validation
- **Revisit Milestone:** Next development sprint

### 3. PDF Content Validation Too Restrictive
**Severity:** 🟡 **Medium** - User experience issue

- **What:** Current 50-character minimum threshold for PDF text extraction may reject valid short documents
- **Why It Was Done:** Quick filtering to avoid processing scanned/empty documents
- **Immediate Impact:** Legitimate short documents (certificates, simple agreements) may be rejected
- **Resolution Path:**
  1. Implement smarter content validation (check for document structure patterns)
  2. Lower threshold and add content quality scoring
  3. Add user option to override validation for trusted documents
- **Affected Files:** `packages/ai/lib/pdf-parser.ts` (line 109)
- **Revisit Milestone:** User feedback iteration

### 4. No OCR Support for Scanned Documents
**Severity:** 🟡 **Medium** - Feature limitation

- **What:** System cannot process scanned documents (image-based PDFs)
- **Why It Was Done:** OCR integration complexity and cost considerations
- **Immediate Impact:** Users with scanned documents cannot use the service
- **Resolution Path:**
  1. Integrate OCR service (Tesseract.js or cloud OCR)
  2. Add document type detection
  3. Implement hybrid text + image processing pipeline
- **Revisit Milestone:** Feature enhancement phase

### 5. Monorepo Architecture Inconsistencies
**Severity:** 🟡 **Medium** - Maintenance burden

- **What:** Package boundaries not consistently respected
- **Issues:**
  - Routes placed outside intended directory structure
  - Shared dependencies without proper interfaces
  - Inconsistent error handling patterns across packages
  - Package exports not properly defined
- **Resolution Path:**
  1. Audit and fix package boundary violations
  2. Standardize error handling patterns
  3. Implement proper package interfaces
  4. Add linting rules for architecture compliance
- **Revisit Milestone:** Code quality sprint

### 6. Development vs Production Parity
**Severity:** 🟡 **Medium** - Deployment risk

- **What:** Different behavior between development and production environments
- **Issues:**
  - Mock content in development vs real parsing in production
  - Environment-specific code paths
  - Different storage backends
  - Inconsistent logging levels
- **Resolution Path:**
  1. Minimize environment-specific code paths
  2. Implement feature flags for environment differences
  3. Add development mode indicators
  4. Standardize logging across environments
- **Revisit Milestone:** Production readiness review

---

## 📋 DEBT REVIEW SCHEDULE

- **Critical Debts:** Review monthly or before any external deployment
- **High-Priority Debts:** Review bi-weekly during development sprints  
- **Medium-Priority Debts:** Review quarterly during architecture reviews

---

## 📝 DEBT ADDITION GUIDELINES

When adding new technical debt:

1. **Classify severity** (Critical 🔴 / High ⚠️ / Medium 🟡)
2. **Document the trade-off reason** (speed vs quality decision)
3. **Set clear resolution criteria** (what needs to be done)
4. **Assign milestone** (when this should be addressed)
5. **Track impact** (what breaks if this isn't fixed)

---

*Last Updated: 2025-06-23*  
*Next Review Due: 2025-06-30*
