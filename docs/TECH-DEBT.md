# Technical and Architectural Debt Register

This document tracks conscious technical and architectural trade-offs made for the sake of speed or to meet specific short-term goals. Each entry should be reviewed at the specified milestone.

---
## 🚨 OUTSTANDING CRITICAL DEBTS

### 1. Trust-Scan Feature Authentication Bypass
**Severity:** 🔴 **Critical** - Security vulnerability

- **What:** The Trust-Scan feature (`/trust-upload`, `/trust-report/[id]`) and its corresponding API route (`/api/trust-scan`) were intentionally placed in a top-level route directory (`/trust-upload`) instead of within the main `/(authenticated)` route group in the `apps/app` codebase.
- **Why It Was Done:** To bypass a runtime `PrismaNeon` database initialization error. The Week 1 MVP goal is to build a database-free prototype, and the `/(authenticated)` routes have a hard dependency on a database connection. This architectural workaround allowed development to proceed quickly without configuring a full database backend.
- **Immediate Impact:** The feature currently lacks user authentication and authorization. The upload and report pages are publicly accessible, which is acceptable for the internal demo phase but is a security risk for production.
- **Resolution Path:**
  1. Set up and configure a development database with the necessary `DATABASE_URL` environment variable.
  2. Move the feature's routes (`/trust-upload`, `/trust-report`) back inside the `apps/app/app/(authenticated)/` directory.
  3. The API route will then be automatically protected by the existing authentication middleware.
- **Revisit Milestone:** Before the first live pilot with an external customer or during the "Production Readiness" phase.

---

## ⚠️ HIGH-PRIORITY DEBTS

### 2. Environment Configuration Chaos
**Severity:** 🟠 **High** - Causes runtime failures

- **What:** 13 different `.env` files across workspace with duplicate environment variable definitions
- **Why It Was Done:** Quick setup without proper environment architecture planning
- **Immediate Impact:** 
  - Missing critical variables in app-specific configs cause runtime failures
  - Developer confusion about which env file to update
  - Inconsistent configuration across apps
- **Resolution Path:**
  1. Create single source of truth for environment variables
  2. Implement environment validation at package level
  3. Remove duplicate configurations
  4. Add environment-specific documentation
- **Revisit Milestone:** Next development iteration

### 3. AI Service Reliability Issues
**Severity:** 🟠 **High** - Production stability risk

- **What:** AI service has multiple reliability issues
- **Current Problems:**
  - Fallback to mock data when AI parsing fails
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

### 4. PDF Content Validation Too Restrictive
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

### 5. No OCR Support for Scanned Documents
**Severity:** 🟡 **Medium** - Feature limitation

- **What:** System cannot process scanned documents (image-based PDFs)
- **Why It Was Done:** OCR integration complexity and cost considerations
- **Immediate Impact:** Users with scanned documents cannot use the service
- **Resolution Path:**
  1. Integrate OCR service (Tesseract.js or cloud OCR)
  2. Add document type detection
  3. Implement hybrid text + image processing pipeline
- **Revisit Milestone:** Feature enhancement phase

### 6. Monorepo Architecture Inconsistencies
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

### 7. Development vs Production Parity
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

*Last Updated: 2025-06-14*  
*Next Review Due: 2025-06-21*
