# Founding Product Spec — AI-Native Procurement Trust Layer (v2.5)

## 1. Product Mission
To make B2B software procurement radically faster and more trustworthy by automating trust evaluation — from RFP to redline — starting with AI-powered vendor truth scoring.

> "We replace blind RFP guesswork with transparent, verifiable vendor trust signals — so procurement stops wasting time on the wrong vendors."

---

## 2. The Wedge (v2.5 MVP)
**Problem:** Procurement teams can’t tell if a vendor is trustworthy, compliant, or realistic until 30+ hours into evaluation.

**Solution:** Vendors upload docs and quotes → Our system auto-generates a "Trust Score" for buyers, including:
- Clause red flags and fallback gaps
- Quote realism and TCO hints
- Ecosystem compatibility

This **single Trust Score output** becomes the buyer’s shortlist filter.

---

## 3. Target User Profiles

### Buyer: Mid-Market Procurement Manager
- Needs: Shortlist quickly, de-risk vendor stack, avoid post-sale regret
- Frustrations: Endless clause review, RFP bias, InfoSec bottlenecks

### Vendor: B2B SaaS Head of Sales / RevOps
- Needs: Get on shortlists, show compliance, prove readiness
- Frustrations: Wasted RFP effort, unclear disqualifications, fake quote competition

---

## 4. The Core Product Loop
1. **Vendor uploads** security docs, pricing, architecture
2. **System scans**:
   - Flag non-standard clauses
   - Score quote realism
   - Map ecosystem compatibility
3. **Buyer receives Trust Score report**
4. **Buyer filters shortlist** or flags vendor for more info

---

## 5. Key Features (MVP Build)
- Trust Score generator (per vendor submission)
- Clause fallback flagging engine (powered by GPT + fallback index)
- Quote Realism scanner (based on heuristics: seat/license mix, usage tiers)
- Compatibility Map: SSO, Slack, Coupa, etc.
- Buyer Report View (PDF or basic web UI)

---

## 6. Key Features (Post-PMF Expansion)
- RFP Bias Detector (pre-wired signal)
- Lemon Index (delivery/support reliability)
- Vendor Co-author Sandbox (collaborative RFP shaping)
- Full Orchestration Engine (internal stakeholder workflows)

---

## 7. Non-Goals (Explicitly NOT Building Now)
- Full-featured RFP authoring tools
- Generic AI copilot for drafting responses
- Sales enablement platforms (Loopio clones)
- CRM-style pipeline tools

---

## 8. Demo Path — Next 3 Weeks
### Week 1
- Build doc upload intake
- Manual backend using GPT API to flag clauses
- Build Trust Score calculation logic (even if rule-based)

### Week 2
- Run 5–10 real vendors through the system
- Produce Trust Reports (PDF or Web)
- Collect feedback from 3–5 buyers

### Week 3
- Build minimal UI to submit docs and view report
- Ship one live loop from vendor → score → buyer view

---

## 9. UX Principles
- One screen = one outcome
- Zero dashboards until value is proven
- Reports must be decision-actionable in under 60 seconds
- Never ask users to do what AI can infer

---

## 10. Why This Wins
- **Unique data loop**: Every vendor scored improves buyer intelligence
- **Category creation**: From chaos to trust layer in SaaS buying
- **Clear wedge**: Clause risk + quote realism = massive early value
- **Scalable to v3**: Trust → Orchestration → Full Procurement OS

---
**Last updated:** [2025-06-11]