# Software Development Lifecycle (SDLC) Policy

**Organization**: Evalia - AI-Powered Procurement Trust Analysis Platform  
**Effective Date**: December 19, 2024  
**Version**: 1.0  
**Owner**: CTO & Platform Engineering  
**Classification**: Internal  

---

## 1. Purpose & Scope

This policy establishes mandatory software development practices for Evalia's AI-powered document trust analysis platform, ensuring enterprise-grade quality, security, and compliance for heavily regulated procurement customers targeting SOC2 Type II certification within 12 months.

**In Scope**: All code, configurations, and deployments for:
- Main application (`apps/app`) - customer-facing platform
- API services (`apps/api`) - backend processing services  
- Web presence (`apps/web`) - marketing and public pages
- Shared packages (`packages/*`) - reusable components and utilities
- Infrastructure as Code, CI/CD pipelines, and third-party integrations

**Out of Scope**: Marketing website content, sales collateral, business operations tools

---

## 2. Development Standards & Requirements

### 2.1 Code Quality Requirements

**Mandatory Requirements**:
- **TypeScript**: All new code MUST be TypeScript with strict mode enabled
- **Linting**: ESLint + Biome configuration compliance (zero errors for production)
- **Code Coverage**: Minimum 80% line coverage for critical revenue paths
- **Documentation**: TSDoc comments for all public APIs and business logic functions

**Architecture Compliance**:
- Follow established monorepo package boundaries (`@repo/*` namespacing)
- All API routes MUST implement proper authentication (no anonymous revenue endpoints)
- Database queries MUST use Prisma with proper error handling
- AI service calls MUST include retry logic and graceful degradation

### 2.2 Security & Authentication Standards

**Authentication Requirements**:
- ALL revenue-generating endpoints (`/api/trust-scan`, `/api/chat`, `/api/document-chat`) MUST require authentication
- Use centralized auth middleware from `@repo/auth` package
- Implement role-based access control (Admin, Legal, Procurement, Read-only)
- Multi-factor authentication enforced for all users

**Data Protection**:
- Sensitive data encrypted at rest (AES-256) and in transit (TLS 1.2+)
- User/organization context required for all data operations
- Input validation and sanitization for all file uploads and user inputs
- No PII in logs or error messages exposed to clients

---

## 3. Testing Requirements

### 3.1 Test Coverage Mandates

**Critical Path Coverage (100% Required)**:
- Authentication and authorization flows
- PDF parsing and AI analysis pipeline (`trust-scan` API)
- Document chat functionality (`document-chat`, `chat` APIs)
- Trust score calculation and report generation
- File upload and storage operations

**Unit Testing (80% Coverage Minimum)**:
- Business logic in `packages/ai/lib/*`
- React components with user interactions
- Utility functions and data transformations
- Error handling and edge cases

**Integration Testing (60% Coverage Minimum)**:
- API endpoints with request/response validation
- Database operations and data integrity
- External service integrations (OpenAI, Vercel Blob)
- Authentication and session management

### 3.2 Test Execution Requirements

**Pre-commit**: Unit tests for modified files must pass
**Pre-merge**: Full test suite must pass with coverage thresholds met
**Pre-deployment**: E2E tests tagged `@critical` must pass for production deployments

**Test Infrastructure**:
- Unit tests: Vitest + React Testing Library + jsdom
- Integration tests: Vitest + node-mocks-http + service mocks
- E2E tests: Playwright with Chrome, Firefox, Safari

**Current Status** ⚠️: Testing infrastructure requires immediate remediation
- Unit tests: 56/64 passing (87.5%) - 8 critical failures requiring fixes
- Integration tests: 32/54 passing (59%) - 22 API failures requiring attention
- E2E tests: Currently broken due to Playwright/Vitest configuration conflict

---

## 4. Development Workflow

### 4.1 Branch Strategy

**Branch Model**: Feature Branch + Main
- `main`: Production-ready code, protected, requires PR + review
- `feature/*`: Feature development branches from main
- `hotfix/*`: Emergency fixes for production issues
- `release/*`: Release preparation branches (optional)

**Branch Protection Rules**:
- Direct commits to `main` prohibited
- Minimum 1 code review required for merge
- All status checks must pass (tests, linting, security scans)
- Branch must be up-to-date with main before merge

### 4.2 Code Review Process

**Mandatory Review Criteria**:
- Security: No hardcoded secrets, proper input validation, authentication checks
- Architecture: Follows established patterns, proper error handling, logging
- Testing: Adequate test coverage for new functionality
- Documentation: Updated for any API changes or new features

**Review Requirements**:
- At least 1 approval from designated code owners
- Security-sensitive changes require additional security team review
- Database schema changes require architecture team approval

### 4.3 Commit Standards

**Commit Message Format**:

**Types**: `feat`, `fix`, `docs`, `test`, `refactor`, `security`, `config`
**Examples**:
- `feat(trust-scan): add retry logic for AI service failures`
- `security(auth): implement rate limiting for chat API`
- `fix(pdf-parser): handle corrupted PDF files gracefully`

---

## 5. Deployment & Release Management

### 5.1 Environment Strategy

**Environments**:
- **Development**: Local development with mock services
- **Staging**: Production-like environment for testing (`staging.evalia.com`)
- **Production**: Live customer-facing environment (`app.evalia.com`)

**Environment Parity**:
- Same infrastructure configuration across all environments
- Same versions of dependencies and runtime environments
- Environment-specific configuration through environment variables only

### 5.2 Deployment Process

**Automated Deployment Pipeline**:
1. **Code Push** → Trigger GitHub Actions workflow
2. **Quality Gates** → Tests, linting, security scans, coverage validation
3. **Build & Package** → Next.js optimized builds for each app
4. **Deploy to Staging** → Automatic deployment for feature branches
5. **Smoke Tests** → Automated verification of core functionality
6. **Production Deployment** → Manual approval required for main branch
7. **Post-deployment Monitoring** → Health checks and alerting

**Deployment Approval Process**:
- Staging deployments: Automatic from any branch
- Production deployments: Require explicit approval from platform engineering
- Emergency hotfixes: CTO approval required with post-incident review

### 5.3 Release Management

**Release Cadence**: Weekly releases to production (Thursdays, 2 PM PST)
**Release Notes**: Mandatory for all production releases
**Rollback Procedure**: Automated rollback capability within 15 minutes
**Feature Flags**: Use for gradual rollout of new features

---

## 6. Security & Compliance Integration

### 6.1 Security Development Lifecycle

**Pre-commit Security Checks**:
- No secrets in code (GitHub secret scanning)
- Dependencies vulnerability scanning (npm audit)
- Code pattern analysis for common security issues

**CI/CD Security Integration**:
- SAST (Static Application Security Testing) with CodeQL
- Dependency vulnerability scanning with Snyk
- Container security scanning for deployment images

### 6.2 Compliance Requirements

**SOC2 Type II Preparation**:
- All code changes tracked with immutable audit trail
- User access reviews quarterly
- Incident response procedures tested monthly
- Data backup and recovery tested quarterly

**Data Privacy Compliance**:
- GDPR/CCPA compliance for customer data handling
- Data retention policies enforced through automated cleanup
- Customer data deletion capabilities implemented and tested

---

## 7. Incident Response & Monitoring

### 7.1 Production Monitoring

**Required Monitoring**:
- Application performance (response times, error rates)
- Infrastructure health (CPU, memory, storage)
- Security events (failed authentications, suspicious activities)
- Business metrics (document processing volumes, trust score distributions)

**Alerting Requirements**:
- Critical alerts: Page on-call engineer immediately
- Warning alerts: Slack notification during business hours
- Info alerts: Dashboard and log aggregation only

### 7.2 Incident Classification

**Severity Levels**:
- **P0 - Critical**: Service unavailable, data breach, security incident
- **P1 - High**: Degraded performance affecting >50% users
- **P2 - Medium**: Feature impairment affecting specific user segments
- **P3 - Low**: Minor issues with workarounds available

**Response Time SLAs**:
- P0: 15 minutes acknowledgment, 1 hour initial response
- P1: 1 hour acknowledgment, 4 hours initial response
- P2: 4 hours acknowledgment, next business day response
- P3: Next business day acknowledgment and response

---

## 8. Document Maintenance & Updates

### 8.1 Review Schedule

**Quarterly Reviews** (March, June, September, December):
- Policy effectiveness assessment
- Process optimization opportunities  
- Technology stack updates requiring policy changes
- Compliance requirement changes

**Annual Reviews**:
- Complete policy overhaul and modernization
- Benchmarking against industry best practices
- Integration with updated compliance frameworks

### 8.2 Change Management Process

**Policy Updates**:
1. **Proposal**: Change request submitted via GitHub issue with `policy-change` label
2. **Review**: Platform engineering team review and impact assessment
3. **Approval**: CTO approval required for major changes, team lead for minor updates
4. **Communication**: All engineering team notification via Slack and email
5. **Implementation**: 30-day grace period for adoption of new requirements
6. **Validation**: Compliance verification through audit checkpoints

**Emergency Policy Updates**:
- Security vulnerabilities or compliance violations: immediate update with post-change review
- Critical process failures: temporary exception with formal policy update within 5 business days

### 8.3 Version Control & Distribution

**Document Storage**: 
- Authoritative version: `docs/testing&platform-health/SDLC.md` in main repository
- Distribution: Internal wiki, onboarding documentation, compliance repository

**Version Tracking**:
- Semantic versioning (Major.Minor.Patch)
- Change log maintained in document header
- All versions tagged in Git for audit trail

**Training & Onboarding**:
- New engineer onboarding includes SDLC policy review and acknowledgment
- Quarterly refresher training for policy updates
- Policy violations addressed through coaching and formal review process

---

**Next Review Date**: March 15, 2025  
**Policy Contact**: CTO, Platform Engineering Team  
**Approval Authority**: Chief Technology Officer  

---

*Document Classification: Internal Use Only*  
*Last Updated: December 19, 2024 by Steve Jobs (Policy Framework Consultant)*
