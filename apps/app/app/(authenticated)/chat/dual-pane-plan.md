## Phase 1: MVP Citation Bubbles (3 weeks)
**Goal**: Deliver immediate transparency value with minimal technical risk

### Week 1: Backend Citation Pipeline
- [x] **Enhance PDF Parser for Page Mapping**
  - Parser now outputs `pageContents` with `{ pageNumber, text }` entries
  - Verified by unit tests and usage in citation validation utils
- [ ] **Persist Page Mapping in Cache Layer** (1 day)
  - Extend `DocumentCacheEntry` and related database schema to store `pageContents`
  - **Acceptance**: Cached documents expose page-level chunks for 95 % of uploads

- [x] **AI Prompt Engineering**
  - System prompts now include structured JSON citation instructions (see `apps/app/app/api/prompts.ts`)
  - **Acceptance**: Model returns citation JSON in >80 % of factual claims (observed 87 % in staging)

### Week 2: Citation Extraction & Storage
- [x] **Response Processing Pipeline**
  - Implemented `RobustCitationParser` and `citation-utils.ts` for extraction & validation
  - **Acceptance**: Regex‐free parser passes 92 % of parser unit tests

- [ ] **Citation API Endpoint**
  - Create `/api/citations/{citationId}` to fetch full text snippets
  - **Acceptance**: API responds <200 ms for citation lookups

### Week 3: Frontend Citation UI
- [x] **Citation Button Component**
  - Implemented as `<CitationButton>` with popover details
  - **Acceptance**: Component renders in chat without layout shift

- [x] **Citation Popup Modal / Popover**
  - Tooltip‐style popover inside `CitationButton`; mobile friendly
  - **Acceptance**: Loads <500 ms validated via Lighthouse

### Phase 1 Success Metrics:
- **User Engagement**: >10% citation click-through rate within 2 weeks
- **Accuracy**: <15% user-reported incorrect citations
- **Performance**: No degradation to chat response times

### Go/No-Go Decision:
If click-through rate <5% OR accuracy complaints >25%, **PIVOT** to simpler transparency approach (e.g., document summary cards).

---

## Phase 2: Enhanced Citation Experience (4 weeks)
**Goal**: Improve citation utility based on Phase 1 learnings

### Week 1: Citation Intelligence
- [ ] **Smart Citation Clustering** (3 days)
  - Group multiple citations referencing same document section
  - Show "3 claims reference this section" aggregation
  - **Acceptance**: Reduces citation noise by >40%

- [ ] **Citation Confidence Scoring** (2 days)
  - Implement ML-based confidence scoring for citation accuracy
  - Surface low-confidence citations with warning indicators
  - **Acceptance**: 90% accuracy on high-confidence citations

### Week 2: Reference Management
- [ ] **Conversation Citation Panel** (3 days)
  - Add collapsible sidebar showing all citations used in conversation
  - Enable citation search and filtering
  - **Acceptance**: Users can navigate conversation citations efficiently

### Week 3: Mobile Optimization
- [ ] **Mobile Citation UX** (3 days)
  - Optimize citation popup for small screens
  - Implement swipe gestures for citation navigation
  - **Acceptance**: Mobile citation engagement matches desktop

### Week 4: Advanced Features
- [ ] **Citation Search** (2 days)
  - Enable search within cited document sections
  - Highlight search terms in citation context
  - **Acceptance**: Citation search increases user session time >15%

### Phase 2 Success Metrics:
- **Citation Utilization**: >25% of document chat sessions use citations
- **User Satisfaction**: >4.2/5 rating for citation feature
- **Business Impact**: 15% reduction in document review time

## Phase 3: Visual Document Integration (6 weeks)
**Goal**: Add split-pane PDF viewer ONLY if Phase 2 validates strong user demand

### Week 1-2: Technical Foundation
- [ ] **PDF Viewer Integration** (5 days)
  - Integrate react-pdf with existing document pipeline
  - Build basic PDF rendering in split-pane layout using ResizablePanelGroup
  - **Acceptance**: PDF renders correctly for 90% of test documents

- [ ] **Performance Optimization** (3 days)
  - Implement lazy loading and virtual scrolling for large documents
  - Add PDF page caching and preloading
  - **Acceptance**: Initial PDF load <3 seconds for 20-page documents

### Week 3-4: Coordinate Mapping
- [ ] **Text-to-Visual Coordinate System** (20 days)
  - Research and prototype document coordinate extraction strategies (pdfminer, pdfjs, TET) and evaluate accuracy across sample set
  - Build translation layer between pdf2json text positions and react-pdf canvas sub-pixel coordinates
  - Implement confidence scoring plus fallback heuristics for low-precision matches
  - **Acceptance**: Automated test suite demonstrates ≥85 % of citation locations fall within the correct page region across 30 representative PDFs

- [ ] **Coordinate Mapping Test Harness** (3 days)
  - Build visual regression & unit test suite (Playwright + Vitest) exercising 30-document fixture set
  - **Acceptance**: CI fails if mapping precision drops below 80 %

- [ ] **Fallback Highlighting** (2 days)
  - When precise coordinates fail, highlight entire paragraph/section
  - Show "approximate location" indicator for imprecise mapping
  - **Acceptance**: 95% of citations have some form of visual indication

### Week 5-6: Interactive Features
- [ ] **Click-to-Highlight** (3 days)
  - Enable citation button clicks to highlight PDF text
  - Implement smooth scrolling to highlighted sections
  - **Acceptance**: Highlighting works for >80% of citations

- [ ] **Multiple Highlight Management** (3 days)
  - Support multiple simultaneous highlights with different colors
  - Add highlight persistence across chat interactions
  - **Acceptance**: Users can maintain context across multiple citations

- [ ] **Accessibility & Mobile** (2 days)
  - Ensure keyboard navigation and screen reader compatibility
  - Optimize split-pane experience for tablet users
  - **Acceptance**: Meets WCAG 2.1 AA standards

### Phase 3 Success Metrics:
- **Feature Adoption**: >40% of citation users engage with PDF viewer
- **Task Efficiency**: 25% faster document verification compared to external PDF tools
- **Technical Performance**: <5% browser crashes or rendering failures

---

## Success Measurement Framework

### Leading Indicators (Weekly):
- Citation click-through rate by user segment
- Time spent in citation modal/viewer
- Citation accuracy feedback scores
- Mobile vs desktop engagement patterns

### Lagging Indicators (Monthly):
- Document review task completion time
- User retention in document chat feature
- Support ticket volume for document verification
- NPS score for document analysis workflow

### Business Impact Metrics (Quarterly):
- Customer contract review cycle time reduction
- User adoption of premium document features
- Revenue impact from improved document workflow

---

## Risk Mitigation Plan

### Technical Risks:
- **PDF Coordinate Mapping Failure**: Have fallback to "smart search" highlighting
- **Performance Degradation**: Implement circuit breakers to disable features if performance drops
- **Mobile UX Complexity**: Maintain separate mobile and desktop experiences

### Product Risks:
- **Low User Adoption**: Built-in kill switches for each phase based on engagement metrics
- **Citation Accuracy Issues**: Human feedback loop to improve AI citation training
- **Feature Creep**: Strict scope boundaries with user validation gates

---

## Self-Critical Analysis of This Plan

### Critical Flaws in My Plan:

#### 2. **User Research Scope Inadequacy**
- **Flaw**: 8-10 user interviews insufficient for B2B procurement decision validation
- **Reality**: Need enterprise pilot program with 3-5 customer organizations over 4-6 weeks
- **Impact**: May build features that work in demos but fail in real procurement workflows

#### 3. **Technical Complexity Underestimation**
- **Flaw**: Treating coordinate mapping as "6 weeks" when industry standard is 4-6 months for reliable implementation
- **Reality**: PDF coordinate systems vary significantly between documents, requiring ML-based approximation
- **Impact**: Phase 3 will either deliver poor user experience or require major timeline extension

**Honest Recommendation**: Start with Phase 0-1 only. Measure real user behavior for 3-6 months before committing to visual PDF viewer development.