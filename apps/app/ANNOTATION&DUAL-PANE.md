# Ticket: Explore and Plan - Implement Claim-Level Citations and Interactive Annotations in Chatbot-Document Split View

## Goal

Investigate and define the approach for adding AI chatbot response citations, where each claim made by the AI is accompanied by a trailing citation button (e.g., [1], [2], etc.). Clicking the citation button highlights the referenced text in the document viewer pane and navigates to the corresponding page/section. This feature is intended to provide transparency by allowing users to verify the source for each claim.

---

## Current Technical State (Critical Context)

### Existing Architecture Gaps:
- **NO VISUAL PDF VIEWER**: Current implementation (`packages/ai/lib/pdf-parser.ts`) only extracts text using `pdf2json` for AI processing
- **TEXT-ONLY CHAT**: Chat interface (`apps/app/app/(authenticated)/chat/`) processes document text but renders no visual documents
- **NO CITATION INFRASTRUCTURE**: AI responses use `streamText` from Vercel AI SDK with no citation tracking or page mapping
- **SINGLE-PANE DESIGN**: Current chat UI is optimized for single-pane experience, not split-view

### Performance Constraints:
- PDF parsing already requires aggressive caching (`apps/app/app/api/lib/document-cache.ts`) due to performance bottlenecks
- Documents average 8-15 pages with 15,000+ characters requiring real-time processing
- Mobile users (67% of B2B procurement) have limited screen real estate for split views

### Existing Assets:
- ✅ `ResizablePanelGroup` components available in design system for split-pane layout
- ✅ PDF text extraction pipeline with page-level content mapping
- ✅ Document upload/processing infrastructure with authentication
- ✅ Real-time chat streaming with Vercel AI SDK

---

## Technical Implementation Strategy

### Phase 1: Citation Data Pipeline (2-3 sprints)
**Goal**: Modify AI responses to include citation metadata WITHOUT visual viewer

#### Backend Changes:
```typescript
// Enhance AI response format in /api/chat/route.ts
interface CitationMetadata {
  id: string;
  pageNumber: number;
  textSnippet: string;
  confidence: number;
  coordinates?: { x: number; y: number; width: number; height: number };
}

interface EnhancedAIResponse {
  content: string;
  citations: CitationMetadata[];
}
```

#### Implementation Approach:
1. **Enhance PDF Parser**: Modify `packages/ai/lib/pdf-parser.ts` to preserve text coordinates from `pdf2json`
2. **AI Prompt Engineering**: Update system prompts to request source citations with page references
3. **Response Processing**: Parse AI responses to extract citation markers and map to document content
4. **Citation UI**: Add simple `[1]` buttons in chat that show page numbers and text snippets in tooltips

**Risk Assessment**: 🟡 Medium complexity. Requires careful prompt engineering and response parsing.

### Phase 2: Visual PDF Viewer (3-4 sprints)
**Goal**: Add split-pane PDF viewer with click-to-highlight

#### Technical Stack:
- **PDF Rendering**: `react-pdf` (15.7k stars, actively maintained)
- **Layout**: Existing `ResizablePanelGroup` from design system
- **Highlighting**: Custom canvas overlay with coordinate mapping

#### Implementation Challenges:
1. **Coordinate Mapping**: Converting `pdf2json` text coordinates to `react-pdf` visual coordinates (significant complexity)
2. **Performance**: Loading both text extraction + visual rendering will impact initial load time
3. **Mobile Experience**: Split-pane UX degrades significantly on mobile devices
4. **Browser Compatibility**: PDF.js rendering issues in older browsers

**Risk Assessment**: 🔴 High complexity. Coordinate mapping is notoriously difficult and error-prone.

### Phase 3: Interactive Annotations (2-3 sprints)
**Goal**: Click citations to highlight and scroll in document viewer

#### Technical Requirements:
- Real-time state synchronization between chat and viewer panes
- Highlight management (multiple, overlapping, persistent)
- Smooth scrolling and zoom integration
- Accessibility compliance (keyboard navigation, screen readers)

---

## Alternative MVP Approach (Recommended)

### Simplified Citation System (1-2 sprints)
**Instead of visual PDF viewer, implement:**

1. **Citation Popup**: Click `[1]` shows modal with:
   - Page number and section
   - Full text excerpt (3-5 sentences)
   - "View in new tab" link to PDF page

2. **Reference Panel**: Collapsible sidebar showing all citations used in conversation

3. **Progressive Enhancement**: Collect user feedback before investing in complex visual viewer

**Benefits:**
- ✅ Delivers core transparency value immediately
- ✅ Works excellently on mobile
- ✅ Significantly lower development risk
- ✅ Can be enhanced to full viewer later based on usage data

---

## Edge Cases & Technical Blockers

### Document Processing Issues:
- **Scanned PDFs**: No selectable text for citation mapping
- **Complex Layouts**: Multi-column documents break coordinate mapping
- **Large Documents**: 50+ page contracts will have performance issues

### User Experience Concerns:
- **Mobile Split-View**: 67% of users access on mobile - split-pane UX is poor
- **Citation Overload**: Dense legal documents could generate 20+ citations per response
- **Context Switching**: Users lose conversation flow when constantly switching panes

### Technical Limitations:
- **Browser PDF Rendering**: Memory usage scales with document size
- **Real-time Sync**: State management complexity between panes
- **Accessibility**: Screen readers struggle with split-pane + PDF annotations

---

## Effort Estimates & Risk Assessment

| Approach | Development Time | Risk Level | User Value |
|----------|------------------|------------|------------|
| **MVP Citation Popup** | 8-12 story points | 🟢 Low | High |
| **Full Split-Pane Viewer** | 25-35 story points | 🔴 High | Medium-High |
| **Interactive Annotations** | +15-20 story points | 🔴 Very High | High |

### Recommended Path Forward:
1. ✅ **Start with MVP Citation Popup** (immediate value, low risk)
2. 📊 **Collect usage analytics** for 2-3 months
3. 🎯 **Evaluate full viewer** based on user demand and technical feasibility

---

## Success Metrics

### User Engagement:
- Citation click-through rate >15%
- User session time increase >20%
- Support tickets about "source verification" decrease >40%

### Technical Performance:
- Chat response time <3 seconds (including citation processing)
- Document processing success rate >95%
- Mobile experience rating >4.0/5.0

---

## Security & Compliance Considerations

- **Document Access Control**: Citations must respect user permissions
- **Data Privacy**: Citation metadata storage and caching policies
- **Audit Trail**: Track citation usage for compliance reporting

---

## Assignees

- **Product**: UX research on citation behavior patterns
- **Backend**: AI pipeline enhancement and citation data structure
- **Frontend**: Responsive citation UI and potential PDF viewer
- **Design**: Mobile-first citation interaction patterns

---

## Priority

**High** – critical for trust, auditability, and transparency of chatbot responses.

**Recommended Decision Point**: Approve MVP citation popup approach for Q1, defer full PDF viewer pending user validation.