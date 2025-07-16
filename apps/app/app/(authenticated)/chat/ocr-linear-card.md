## STORY PH0-004 — OCR Pipeline Spike *(Mini-Iteration)*
| Field | Content |
|-------|---------|
| **Type** | Spike |
| **Description** | Evaluate managed OCR API (Google Vision/AWS Textract) on 10 scanned contracts (rotated pages, stamps). Measure text accuracy and coordinate fidelity. |
| **Acceptance Criteria** |<br>- Minimum Viable: ≥85% accuracy, pipeline doesn't break<br>- Target: ≥90% accuracy, <8s processing time<br>- Stretch: ≥95% accuracy, bounding boxes accurate within 5px |
| **Decision** | If accuracy < 90% *or* bounding boxes unreliable, defer full OCR integration to Phase 2 and adopt "approximate match" fallback. |

## Technical Approach: Managed OCR API

**Selected**: Option A – Google Cloud Vision API (Document Text Detection)
- **Cost**: ~$0.10 per spike run (10 docs × 10 pages × $0.001/page)
- **Bundle Impact**: Zero (external API calls only)
- **Performance**: <3s typical response time
- **Accuracy**: 90-95% on standard scanned documents
- **Lock-in**: Medium (API-specific response format, but abstracted behind `runOcr()`)

## Revised Implementation Plan

### Phase 0: Environment & Feature Flag Setup (Steps 0)
**Scope**: Prerequisites before any OCR work
```typescript
// packages/feature-flags/index.ts
export const isOCRSpikeEnabled = createFlag('isOCRSpikeEnabled');

// .env.local additions
GOOGLE_CLOUD_VISION_API_KEY=your-api-key
```

**Tests**: Feature flag toggles correctly, credentials validation

### Phase 1: OCR Infrastructure (Steps 10-11)
**Scope**: API integration without touching existing pipeline
```typescript
// packages/ai/lib/ocr-parser.ts
export interface BoundingBox {
  page: number;
  x: number;        // Absolute pixels from PDF top-left
  y: number;        // Absolute pixels from PDF top-left  
  width: number;    // Pixels
  height: number;   // Pixels
  confidence: number;
  text: string;
}

export interface OcrResult {
  text: string;
  confidence: number;
  boundingBoxes: BoundingBox[];
  processingTimeMs: number;
  estimatedCost: number;
}

export async function runOcr(documentUrl: string): Promise<OcrResult>
```

**Tests**: 
- Unit: Mock Google Vision responses with coordinate conversion
- Integration: Real API call with test fixture + cost tracking
- Error handling: Invalid credentials, quota exceeded, malformed PDF, coordinate conversion edge cases

### Phase 2: Feature Flag & Pipeline Integration (Steps 8-9)
**Scope**: Wire OCR into `processDocumentInBackground()` behind feature flag
```typescript
// In processDocumentInBackground()
if (parseResult.source === 'fallback' && featureFlags.isOCRSpikeEnabled()) {
  const ocrResult = await runOcr(documentUrl);
  // Cache OCR results separately
}
```

**Tests**:
- Integration: Full pipeline with OCR enabled/disabled
- Error recovery: OCR timeout, API failure graceful degradation

### Phase 3: Cache & Status Integration (Steps 11-12)
**Scope**: Store OCR results, update status polling
```typescript
// Enhanced document cache entry
interface DocumentCacheEntry {
  // ... existing fields
  ocrText?: string;
  ocrConfidence?: number;
  ocrBoundingBoxes?: BoundingBox[];
  parseSource: 'extracted' | 'ocr' | 'fallback' | 'error';
}
```

### Phase 4: Accuracy Measurement & Reporting (Step 13)
**Scope**: Batch processing script + accuracy calculation
```bash
pnpm ts-node scripts/ocr/run-spike.ts ./test-fixtures/scanned-contracts
```

## Error Handling Strategy

### Graceful Degradation Path
1. **API Failure**: Log error, fall back to existing "text extraction failed" message
2. **Timeout (>8s)**: Cancel request, cache failure state, surface user-friendly error
3. **Invalid PDF**: Detect early (encrypted/corrupted), skip OCR, return clear error
4. **Quota Exceeded**: Log incident, disable OCR temporarily, alert team

### User Experience
- **Success**: "Document processed with OCR" + confidence score
- **Partial**: "Text extracted with moderate confidence" 
- **Failure**: "Unable to extract text from scanned document"

### Monitoring & Observability
```typescript
// Log OCR attempts with outcome
logger.info('ocr_attempt', {
  documentId,
  fileName,
  confidence: result.confidence,
  processingTimeMs: result.processingTimeMs,
  charCount: result.text.length,
  success: true
});
```

## Technical Constraints & Mitigations

| Constraint | Mitigation |
|------------|------------|
| **10s Vercel timeout** | Set 8s timeout on OCR API calls, fail fast |
| **Parallel upload limit** | Use `p-limit(5)` for concurrent OCR requests |
| **API rate limits** | Implement exponential backoff, queue requests |
| **Cost control** | Feature flag killswitch, daily budget alerts |

## Testing Strategy

### Coverage Targets
- **Unit Tests**: ≥90% for OCR parser, bounding box utils
- **Integration Tests**: ≥80% for pipeline integration
- **E2E Tests**: Single critical path (upload → OCR → success)

### Test Fixtures
```
test-fixtures/ocr-spike/
├── scanned-contract-01.pdf     # High quality scan
├── scanned-contract-02.pdf     # Rotated + stamps  
├── scanned-contract-03.pdf     # Poor quality/faded
├── encrypted-contract.pdf      # Should fail gracefully
└── ground-truth/
    ├── contract-01-expected.txt
    └── contract-01-boxes.json
```

### Accuracy Measurement
```typescript
// scripts/ocr/score-accuracy.ts
function calculateAccuracy(
  extracted: string, 
  groundTruth: string
): number {
  // Character-level Levenshtein distance
  // Account for whitespace normalization
}
```

## Exit Criteria & Success Metrics

### Spike Success (Go Decision)
- [ ] ≥90% accuracy on 8/10 test documents
- [ ] <8s processing time average
- [ ] Bounding boxes within 5px of ground truth
- [ ] Zero regressions in existing PDF/DOCX flows
- [ ] Cost <$0.50 for full spike execution

### Spike Failure (No-Go Decision)  
- [ ] <85% accuracy OR >10s processing time
- [ ] Bounding boxes >15px deviation
- [ ] Breaks existing document pipeline
- [ ] Cost >$2.00 per spike run

## Risk Analysis & Mitigation

### Top 3 Technical Risks
1. **API Reliability**: Google Vision downtime during spike
   - *Mitigation*: Fallback to OCR.space API, retry logic
2. **Accuracy Expectations**: Scanned contracts may be lower quality than expected
   - *Mitigation*: Tiered success criteria, document quality analysis
3. **Performance**: API latency impacts user experience  
   - *Mitigation*: Async processing, status polling, timeout handling

### Business Risks
1. **Vendor Lock-in**: Google Vision API pricing changes
   - *Mitigation*: Abstract behind `runOcr()` interface, evaluate alternatives
2. **Regulatory**: Sending customer documents to Google
   - *Mitigation*: Check compliance requirements, consider self-hosted alternatives

## Implementation Timeline

| Phase | Duration | Deliverable |
|-------|----------|-------------|
| 0 | 0.5 day | Environment setup + test data + feature flag |
| 1 | 1 day | OCR parser + unit tests |
| 2 | 1 day | Pipeline integration + feature flag |
| 3 | 0.5 day | Cache integration + status updates |
| 4 | 0.5 day | Batch processing + accuracy report |

**Total**: 3.5 days for spike completion + 0.5 day buffer = **4 days**

## Final Critical Improvements

### 📋 **Pre-Implementation Checklist**
Before starting Phase 1:
- [ ] Google Cloud Vision API access confirmed + API key obtained
- [ ] 10 scanned contract PDFs sourced (varying quality levels)
- [ ] Ground truth text files manually created for accuracy measurement
- [ ] Feature flag `isOCRSpikeEnabled` implemented and tested
- [ ] Cost monitoring alert configured (fail-safe at $1.00)
- [ ] Coordinate system conversion strategy validated (normalized → pixels)

### 🔍 **Enhanced Error Handling Matrix**
| Error Scenario | Detection | Recovery | User Experience |
|----------------|-----------|----------|-----------------|
| API Key Invalid | HTTP 401 | Disable OCR, log alert | "OCR temporarily unavailable" |
| Quota Exceeded | HTTP 429 | Exponential backoff | "Processing slower than usual" |
| PDF Corruption | Vision API error | Skip OCR, use fallback | "Text extraction failed" |
| Network Timeout | AbortController | Retry once, then fail | "Processing timeout" |
| Cost Overrun | Real-time tracking | Kill spike execution | Alert team immediately |

### ⚡ **Performance Safeguards**
```typescript
// Built-in cost and performance monitoring
const OCR_LIMITS = {
  MAX_PROCESSING_TIME_MS: 8000,
  MAX_COST_PER_SPIKE_USD: 1.00,
  MAX_CONCURRENT_REQUESTS: 5,
  MAX_DOCUMENT_SIZE_MB: 20
} as const;
```

Before we implement the following changes, I want to hear about your input about this prompt. Ultra think first and give feedback on how this prompt can be improved so your task can be more focused and deliver exact correct result with minimum blockers and tech debts.

<!-- SYSTEM -->
You are a senior full-stack TS/Node engineer obsessed with small PRs, airtight tests,
and ruthless respect for platform limits (Vercel 10 MB bundle / 10 s CPU).

<!-- CONTEXT -->
<interaction_flow>
@interaction-flow.xml 
</interaction_flow>

<spec>
  <!-- everything from "User Story" down to "Assumptions" -->
</spec>

<risk_checklist>
{{Engineering Implementation Risk Checklist}
</risk_checklist>

<!-- ACCEPTANCE CRITERIA -->
<acceptance>
{{ACCEPTANCE_CRITERIA}}
<!-- must include ≥0.95 OCR accuracy, no regressions, 10-file upload, etc. -->
</acceptance>

<!-- CONSTRAINTS -->
<constraints>
{{CONSTRAINTS}}   <!-- Vercel limits, 5-parallel throttle, dynamic import, etc. -->
</constraints>

<!-- INSTRUCTIONS -->
<instructions>
1. **Pre-flight thinking**  
   a. Re-read <risk_checklist>. In <thinking> list the top 3 risks for this feature.  
   b. Parse <interaction_flow>. For every row you work on, copy its `Step` number(s) into the slice name.

2. **Vertical slice loop**  
   for each minimal user-visible increment (usually 1–2 flow steps):
   ─ Plan → Code → Tests → Commit  
   ─ Commit message: `feat(ocr): step{{N}} {{SLICE_NAME}} — refs #{{TICKET}}`.  
   ─ Update `## Execution Notes` in @feature-report.md  with:  
     ```md
     ### Step {{N}} – {{SLICE_NAME}}
     - Covered flow rows: 7-9
     - Risks & mitigations: …
     - Accuracy target: …
     - Status: done / blocked
     ```

3. **Testing discipline**  
   • Unit + integration coverage ≥ {{COVERAGE_TARGET}}%.  
   • Include happy- & sad-path fixtures (encrypted PDF, mixed-content, oversized file).  
   • Guard against test over-fitting; measure real accuracy via `scripts/ocr/score-accuracy.ts`.
@testing-pyramid.md @TESTING-STANDARDS-MVP.md 

4. **Constraint enforcement**  
   • CI fails if bundle > 10 MB or OCR call > 10 s CPU.  
   • Throttle parallel uploads with `p-limit(5)`.  
   • Dynamic-import `tesseract.js`; clean up temp files.

5. **Tool use**  
   • Run lints, type-checks, **and** tests in parallel where safe.  
   • Remove scratch artefacts before final commit.

6. **Review routing**  
   • Tag `@{{REVIEWER}}` on each PR; block merges without checklist answers.

7. **Exit**  
   • When <acceptance> satisfied, generate `ocr-spike-report.md` with table of accuracies.  
   • Record go/no-go comment in Linear story.

Implementation Phases:
Phase 1: Infrastructure (parser interface, cache, feature flag)
Phase 2: Integration (wire into existing pipeline, error handling)  
Phase 3: OCR Engine (tesseract.js implementation, optimization)
Phase 4: Validation (accuracy measurement, performance tuning)

</instructions>

<!-- OUTPUT FORMAT -->
<thinking>…private analysis…</thinking>
<answer>
PR: {{URL}}  
Slice: Step {{N}} – {{SLICE_NAME}}  
Coverage: {{xx}} %  
Accuracy: {{yy}}  
Next: {{NEXT_SLICE}}
</answer>

Error Handling Requirements:
- Graceful degradation: If OCR fails, fall back to "text extraction failed" message
- User feedback: Clear error messages for encrypted/corrupted files
- Monitoring: Log OCR failures with document characteristics for analysis
- Timeout handling: Kill OCR processes exceeding 10s, cache failure state