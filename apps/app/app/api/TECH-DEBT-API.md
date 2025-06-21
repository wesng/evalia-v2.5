# API Technical Debt Register

This document tracks conscious technical and architectural trade-offs made for the API layer specifically. Each entry should be reviewed at the specified milestone.

**Last Audit**: 2024-12-19  
**Status**: Mixed - 3 items resolved ✅, 5 items require coordination ⚠️

---

## 1. No Authentication on Revenue APIs 🔴

**What**: All core revenue-generating APIs (`/api/chat`, `/api/document-chat`, `/api/trust-scan`) lack authentication checks, allowing anonymous access to paid AI services.

**Why it was done**: Rapid prototyping approach prioritized core functionality over security infrastructure during MVP development phase.

**Immediate Impact**:
- Unlimited cost exposure to OpenAI API abuse
- Cannot implement user-based pricing or billing
- No audit trail for compliance requirements
- Fails SOC2 and enterprise security standards
- Anonymous users can drain AI service budget

**Suggested Resolution Path**:
1. Implement backward-compatible auth middleware that logs but doesn't block
2. Coordinate with frontend team to add authentication headers to all API calls
3. Add user context extraction to all revenue APIs
4. Switch from optional to required authentication after frontend ready
5. Add per-user rate limiting and usage tracking

**Revisit Milestone**: Before enterprise demos (CRITICAL - deployment blocker)

---

## 2. Missing User/Organization Context 🔴

**What**: APIs don't associate operations with users or organizations - documents uploaded with no ownership, conversations not linked to users.

**Why it was done**: Single-tenant MVP approach avoided multi-tenant complexity during initial development to accelerate time to market.

**Immediate Impact**:
- Multi-tenant architecture fundamentally broken
- Cannot implement per-organization data isolation
- No usage tracking per customer for billing
- Data privacy violations possible (users can access others' data)
- Scaling to multiple customers impossible

**Suggested Resolution Path**:
1. Add user/org context extraction from authentication
2. Update database schema to include user_id and org_id on all operations
3. Implement data isolation middleware
4. Add per-organization storage and processing limits
5. Create organization-scoped API endpoints

**Revisit Milestone**: Deployment sprint only (requires breaking database changes)

---

## 3. Rate Limiting Bypass Vulnerability ✅

**What**: Rate limiting was bypassed during test environments using `process.env.NODE_ENV !== 'test'` checks instead of proper configuration.

**Why it was done**: Quick workaround to prevent rate limiting from interfering with automated testing during development.

**Immediate Impact**:
- **RESOLVED** - Enterprise security patterns now implemented
- **RESOLVED** - Configuration-based rate limiting operational
- **RESOLVED** - Test environment properly isolated

**Suggested Resolution Path**:
- ✅ **COMPLETED** - Replaced hardcoded environment checks with `apiConfig.enableRateLimiting`
- ✅ **COMPLETED** - Centralized configuration system implemented
- ✅ **COMPLETED** - Enterprise-grade rate limiting patterns deployed

**Revisit Milestone**: ✅ **RESOLVED** (December 19, 2024)

---

## 4. Inconsistent Error Handling ⚠️

**What**: Different error response formats across APIs - some use `NextResponse.json()`, others use `new Response()`, with inconsistent error structures.

**Why it was done**: Multiple developers implemented endpoints independently without shared error handling patterns during rapid development phase.

**Immediate Impact**:
- Frontend error handling becomes unpredictable
- Debugging and monitoring difficult due to inconsistent logging
- Poor developer experience when consuming APIs
- Cannot implement unified error tracking across services

**Suggested Resolution Path**:
1. Create standardized error response utility function
2. Implement dual format support (old + new) during transition
3. Update frontend to handle new standardized error format
4. Migrate all APIs to use new error handling utility
5. Remove legacy error format support

**Revisit Milestone**: After frontend coordination (gradual rollout required)

---

## 5. Missing Input Validation & Sanitization ⚠️

**What**: APIs lack comprehensive input validation - no file size limits, filenames passed directly to storage, raw error messages exposed.

**Why it was done**: MVP prioritized core functionality over security hardening to achieve faster feature delivery during prototyping.

**Immediate Impact**:
- Security vulnerabilities through malicious file uploads
- Storage abuse possible with unlimited file sizes
- Path traversal attacks possible through filename manipulation
- Information disclosure through verbose error messages

**Suggested Resolution Path**:
1. Analyze current input patterns from production logs
2. Implement permissive validation that accepts all current usage patterns
3. Add file size limits and type validation
4. Sanitize filenames and storage paths
5. Gradually tighten validation as usage patterns stabilize

**Revisit Milestone**: After usage pattern analysis (additive implementation only)

---

## 6. Collaboration Auth Parameter Mismatch ⚠️

**What**: Collaboration auth API requires `userId` parameter in request but never validates it matches the authenticated user.

**Why it was done**: Real-time collaboration features implemented with placeholder auth pattern during development of core collaboration functionality.

**Immediate Impact**:
- Confusing API design for frontend developers
- Potential security hole if parameter validation added later
- Inconsistent with other API authentication patterns
- Maintenance overhead for redundant parameter

**Suggested Resolution Path**:
1. Audit all collaboration API usage patterns
2. Either validate userId matches authenticated user OR remove redundant parameter
3. Update frontend collaboration components if parameter removed
4. Document final collaboration auth pattern

**Revisit Milestone**: During collaboration feature testing (deployment sprint)

---

## 7. Duplicate Prompt Engineering ✅

**What**: Identical AI prompt instructions duplicated across `createDocumentAnalysisPrompt` and `createDocumentChatPrompt` functions.

**Why it was done**: Copy-paste development approach during rapid AI integration to avoid over-engineering abstractions in early prototype.

**Immediate Impact**:
- **RESOLVED** - Code duplication eliminated through proper abstraction
- **RESOLVED** - Maintenance overhead reduced with shared constants
- **RESOLVED** - Consistent prompt behavior across all document APIs

**Suggested Resolution Path**:
- ✅ **COMPLETED** - Extracted shared `DOCUMENT_ANALYSIS_INSTRUCTIONS` constant
- ✅ **COMPLETED** - Created utility functions for common prompt sections
- ✅ **COMPLETED** - Eliminated 100% duplication with composable functions

**Revisit Milestone**: ✅ **RESOLVED** (December 19, 2024)

---

## 8. Hardcoded Environment Checks ✅

**What**: Business logic scattered with `process.env.NODE_ENV` checks instead of proper configuration management.

**Why it was done**: Quick conditional logic during development to handle different deployment environments without building configuration system.

**Immediate Impact**:
- **RESOLVED** - Centralized configuration system implemented
- **RESOLVED** - Environment-specific logic properly abstracted
- **RESOLVED** - Enterprise-grade configuration patterns deployed

**Suggested Resolution Path**:
- ✅ **COMPLETED** - Created centralized `apiConfig` system
- ✅ **COMPLETED** - Replaced hardcoded checks with configuration flags
- ✅ **COMPLETED** - Improved testability and deployment flexibility

**Revisit Milestone**: ✅ **RESOLVED** (December 19, 2024)

---

## 9. Streaming Response Format Dependency 🔴

**What**: Backend APIs use AI SDK `toDataStreamResponse()` which outputs specific streaming format (`0:"text"`, `d:`, `e:` events) that frontend must parse exactly, creating tight coupling.

**Why it was done**: Used AI SDK's built-in streaming response format during rapid prototyping without considering frontend parsing complexity or future format flexibility.

**Immediate Impact**:
- **Tight coupling** - Frontend streaming parsers must match exact AI SDK output format
- **Version lock-in** - AI SDK updates could break frontend without coordination
- **Format fragility** - Any streaming format changes require synchronized frontend/backend updates
- **Testing complexity** - Must test exact streaming format compliance

**Technical Details**:
```typescript
// Backend: AI SDK streaming format
return result.toDataStreamResponse();
// Outputs: f:{}, 0:"Hello", 0:"!", d:{finishReason}, e:{usage}

// Frontend: Must parse exact format
if (line.startsWith('0:')) {
  const textDelta = JSON.parse(line.slice(2));
  // Tightly coupled to AI SDK internal format
}
```

**Suggested Resolution Path**:
1. Create streaming response adapter layer in backend
2. Implement format-agnostic streaming protocol
3. Add version negotiation for streaming format compatibility
4. Abstract frontend parsing to handle multiple formats
5. Add comprehensive streaming format tests

**Revisit Milestone**: **CRITICAL** - Before AI SDK version updates or additional streaming features

**Risk Assessment**: 
- **High** - AI SDK updates will break frontend streaming
- **Maintenance burden** - Format changes require coordinated releases

---

## 10. Missing Request Correlation & Tracing 🔴

**What**: No correlation IDs or request tracing across API endpoints, making production debugging and user issue resolution impossible.

**Why it was done**: Focused on core functionality during rapid development without implementing production-grade observability infrastructure.

**Immediate Impact**:
- **Production debugging impossible** - Cannot trace user requests across system boundaries
- **Customer support burden** - Issues cannot be diagnosed from logs
- **Performance monitoring gaps** - No visibility into request flow bottlenecks
- **Security audit failures** - Cannot track user actions for compliance

**Technical Details**:
```typescript
// Current: Isolated logging per endpoint
console.log('[AI Chat] Processing chat request with', messages.length, 'messages');
// No correlation with frontend requests or user context
```

**Suggested Resolution Path**:
1. Implement correlation ID middleware for all API routes
2. Add request tracing headers (X-Request-ID, X-User-ID)
3. Create structured logging with correlation context
4. Implement distributed tracing for multi-service requests
5. Add user session context to all log entries

**Revisit Milestone**: **CRITICAL** - Before enterprise production deployment

**Dependencies**: 
- Frontend correlation ID generation
- Centralized logging infrastructure

---

## 11. Error Response Format Inconsistency ⚠️

**What**: Different error response formats across APIs during recent fixes - streaming errors vs JSON errors, inconsistent error structures and status codes.

**Why it was done**: Added error handling during emergency fixes without standardizing response formats across all endpoints.

**Immediate Impact**:
- **Frontend error handling complexity** - Must handle multiple error formats
- **Inconsistent user experience** - Different error messages and recovery flows
- **Testing burden** - Must test multiple error response patterns
- **API documentation drift** - Inconsistent error contract documentation

**Technical Details**:
```typescript
// Inconsistent error responses:
// Some endpoints: NextResponse.json({ error: 'message' }, { status: 400 })
// Others: new Response(JSON.stringify({ error: 'message' }), { status: 400 })
// Streaming: Text-based error messages mixed with JSON
```

**Suggested Resolution Path**:
1. Create standardized error response utility function
2. Implement backward-compatible error format during transition
3. Update all endpoints to use standardized error handling
4. Add error format validation tests
5. Update frontend to handle unified error format

**Revisit Milestone**: **MEDIUM** - During next API refactor cycle

---

## 📊 **UPDATED RESOLUTION STATUS**

### **✅ Phase 1: Safe Fixes (COMPLETED)**
*Resolved without product development impact*
- [x] **#3** Rate limiting bypass vulnerability
- [x] **#7** Duplicate prompt engineering  
- [x] **#8** Hardcoded environment checks
- **Result**: 3/11 issues resolved, enterprise security patterns established

### **🚨 Phase 2: Critical Architecture Fixes (NEW - URGENT)**
*Deployment blockers requiring immediate attention*
- [ ] **#9** Streaming response format dependency
- [ ] **#10** Missing request correlation & tracing
- [ ] **#1** Authentication (still critical)
- [ ] **#2** User/organization context (still critical)
- **Timeline**: 8-12 hours critical infrastructure work

### **⚠️ Phase 3: Coordination Required (NEXT SPRINT)**
*Requires frontend coordination to avoid breaking changes*
- [ ] **#4** Inconsistent error handling (gradual rollout strategy)
- [ ] **#5** Input validation (additive implementation)
- [ ] **#11** Error response format inconsistency (new)
- **Timeline**: 10-13 hours with frontend coordination

### **🔧 Phase 4: Deployment-Time (DEPLOYMENT SPRINT)**
*Breaking changes requiring coordinated deployment*
- [ ] **#6** Collaboration auth cleanup
- **Timeline**: 4-6 hours during deployment milestone

### **Enterprise Readiness Blockers**
- 🔴 **Authentication** - Required for security compliance
- 🔴 **User context** - Required for multi-tenant billing
- 🔴 **Streaming format coupling** - Required for maintainable releases
- 🔴 **Request correlation** - Required for production support
- 🟡 **Error handling** - Required for professional UX

**Critical Path Impact**: The streaming format dependency and correlation gaps are now **deployment blockers** that must be resolved before any production release.

---

## 📝 DEBT ADDITION GUIDELINES

When adding new technical debt:

1. **Classify severity** (Critical 🔴 / High ⚠️ / Medium 🟡)
2. **Document the trade-off reason** (speed vs quality decision)
3. **Set clear resolution criteria** (what needs to be done)
4. **Assign milestone** (when this should be addressed)
5. **Track impact** (what breaks if this isn't fixed)
