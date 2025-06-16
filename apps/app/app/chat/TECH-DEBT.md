# Technical and Architectural Debt Register

This document tracks conscious technical and architectural trade-offs made for the sake of speed or to meet specific short-term goals. Each entry should be reviewed at the specified milestone.

## 1. Content-Type Middleware Conflict (CRITICAL)

**What**: Multipart/form-data requests to `/api/document-chat` are being rejected with "Content-Type was not one of 'multipart/form-data' or 'application/x-www-form-urlencoded'" error before reaching the endpoint.

**Why it was done**: Unknown - appears to be unintended middleware interference blocking legitimate file uploads.

**Immediate Impact**: 
- Document upload functionality is completely broken
- Users cannot upload PDFs for analysis
- Core chatbot feature is non-functional

**Suggested Resolution Path**:
1. Audit all middleware in `/middleware.ts` for Content-Type restrictions
2. Check Next.js configuration for body parsing overrides
3. Review Clerk auth middleware for request filtering
4. Add middleware bypass for `/api/document-chat` route if needed
5. Implement proper multipart parsing debugging

**Revisit Milestone**: IMMEDIATE - blocking core functionality

---

## 2. Dual API Architecture Complexity

**What**: Maintaining two separate chat endpoints (`/api/chat` and `/api/document-chat`) with overlapping functionality.

**Why it was done**: Rapid prototyping approach to separate document-aware and general chat capabilities without refactoring existing patterns.

**Immediate Impact**:
- Code duplication in error handling and AI SDK integration
- Maintenance overhead for two similar endpoints  
- Potential confusion for future developers
- Inconsistent response patterns between endpoints

**Suggested Resolution Path**:
1. Merge endpoints into single `/api/chat` with mode detection
2. Use request parameters to determine document vs general chat
3. Consolidate streaming and non-streaming logic
4. Implement unified error handling and logging

**Revisit Milestone**: After core functionality is stable (v0.2.0)

---

## 3. Legacy Routing Dependencies

**What**: Keeping `/trust-upload` page as a routing hub instead of direct chat integration.

**Why it was done**: Minimized disruption to existing user flows while implementing new unified interface.

**Immediate Impact**:
- Extra navigation step for users
- Cognitive overhead with multiple interface options
- Confusion between "specialized tools" and unified interface
- Maintenance of redundant UI patterns

**Suggested Resolution Path**:
1. Direct routing: `/trust-upload` → `/chat`
2. Remove legacy specialized tool options
3. Implement mode selection within chat interface
4. Update all internal links and documentation

**Revisit Milestone**: When user adoption of unified interface is confirmed (3 months)

---

## 4. File Upload Ephemeral Processing

**What**: PDF files are processed directly from FormData without persistence or cleanup mechanisms.

**Why it was done**: Minimized infrastructure dependencies and storage costs for MVP implementation.

**Immediate Impact**:
- No conversation context persistence across sessions
- Memory inefficiency for large documents
- Cannot reference previous uploads
- No audit trail for processed documents

**Suggested Resolution Path**:
1. Implement temporary file storage with TTL
2. Add conversation persistence to database
3. Create document reference system
4. Implement proper cleanup jobs
5. Add file size and type validation

**Revisit Milestone**: When conversation persistence is required (v0.3.0)

---

## 5. AI SDK Error Handling Gaps

**What**: Basic error handling without granular error classification or user-friendly messaging.

**Why it was done**: Prioritized core functionality over comprehensive error scenarios during initial implementation.

**Immediate Impact**:
- Generic error messages confuse users
- No differentiation between API limits, parsing errors, or system failures
- Difficult debugging and monitoring
- Poor user experience during failures

**Suggested Resolution Path**:
1. Implement error classification system
2. Add user-friendly error messages with suggested actions
3. Implement retry logic for transient failures
4. Add comprehensive logging and monitoring
5. Create error recovery flows

**Revisit Milestone**: After Content-Type issue resolution (v0.1.2)

---

## 6. Component Integration Coupling

**What**: Chat interface directly imports and manages PDF parsing, AI processing, and file handling responsibilities.

**Why it was done**: Rapid prototyping with direct integration to avoid over-engineering abstractions.

**Immediate Impact**:
- Tight coupling makes testing difficult
- Component becomes bloated with multiple responsibilities
- Hard to reuse chat functionality in other contexts
- Violates single responsibility principle

**Suggested Resolution Path**:
1. Extract document processing to dedicated service layer
2. Create chat context provider for state management
3. Implement proper service abstractions
4. Add comprehensive unit tests for each layer
5. Consider micro-frontend architecture for modularity

**Revisit Milestone**: When adding additional document types or chat contexts (v0.4.0)

---

## 7. TypeScript Type Safety Compromises

**What**: Potential loose typing in FormData handling and AI SDK integration.

**Why it was done**: Speed of implementation over strict type safety during prototyping phase.

**Immediate Impact**:
- Runtime errors possible due to type mismatches
- Reduced IDE support and autocompletion
- Harder to refactor safely
- Technical debt for future type system migration

**Suggested Resolution Path**:
1. Audit all @ts-ignore statements
2. Create proper TypeScript interfaces for all data structures
3. Add runtime validation with libraries like Zod
4. Implement strict typing for AI SDK responses
5. Add type safety tests

**Revisit Milestone**: Before production release (v1.0.0)