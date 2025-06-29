## STORY PH0-004 — OCR Pipeline Spike *(Mini-Iteration)*
| Field | Content |
|-------|---------|
| **Type** | Spike |
| **Description** | Evaluate Tesseract on 10 scanned contracts (rotated pages, stamps). Measure text accuracy and coordinate fidelity. |
| **Acceptance Criteria** |<br>- ≥ 95 % character accuracy on body text.<br>- JSON output includes bounding boxes suitable for later highlighting. |
| **Decision** | If accuracy < 90 % *or* bounding boxes unreliable, defer full OCR integration to Phase 2 and adopt “approximate match” fallback. |