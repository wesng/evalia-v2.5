# AI-Native Procurement Trust Layer – **Product Spec v3.1**

_Last updated: 2025-06-16_

> **Change log (v3.1)**  
> • Added **§13 Security & Compliance Foundations** (new mandatory baseline)  
> • Updated **§6 Architecture & Integrations** to reference baseline controls  
> • Tightened **§5 Non-Functional Requirements** with verifiable controls  
> • Inserted compliance milestones in **§8 Timeline**

---

## 📑 Table of Contents
1. [Product Mission](#product-mission)
2. [Vertical-MVP Strategy](#vertical-mvp-strategy)
3. [Core Jobs to Be Done](#core-jobs-to-be-done)
4. [Feature Impact × Integration Matrix](#feature-matrix)
5. [MVP Scope (Day-0)](#mvp-scope)
6. [Architecture & Integrations](#architecture)
7. [Pricing Hypotheses](#pricing)
8. [Milestones & Timeline](#timeline)
9. [KPIs & Success Metrics](#kpis)
10. [UX Principles](#ux-principles)
11. [Out-of-Scope / Non-Goals](#non-goals)
12. [Future Roadmap](#future-roadmap)
13. [Security & Compliance Foundations](#security-compliance)

---

## 1  Product Mission  <a id="product-mission"></a>
Make enterprise software procurement **radically faster and audit‑safe** by automating trust evaluation—from RFP intake to legal sign‑off—starting with an AI‑driven bias & clause engine that both **Procurement (Olivia)** and **LegalOps (Marcus)** rely on.

> _"We remove 30+ hours of manual vetting and give stakeholders an exportable, regulator‑ready trust file in < 10 minutes."_

---

## 2  Vertical‑MVP Strategy  <a id="vertical-mvp-strategy"></a>
| Focus | Persona | Success Definition |
|-------|---------|--------------------|
| **Procurement Orchestration** | **Olivia Tan – Head of Procurement Transformation** | Cuts parallel RFP cycle‑time ≥ 50 % and proves value to Finance & CIO |
| **Clause & Compliance Intelligence** | **Marcus Leong – LegalOps Manager** | Surfaces fallback gaps + UCT audit log in < 5 min without leaving the tool |

We ship a **full‑stack flow** that these two personas can complete without ERP/CLM integrations.

---

## 3  Core Jobs to Be Done  <a id="core-jobs-to-be-done"></a>
1. **Run parallel vendor evaluations** without losing track of status or stakeholders.
2. **Generate clause fallback & UCT compliance evidence** that stands up to audit.
3. **Export a single Trust Report** that Finance / CIO can approve instantly.

---

## 4  Feature Impact × Integration Matrix  <a id="feature-matrix"></a>
|                       | **Low Integration** | **High Integration** |
|-----------------------|---------------------|----------------------|
| **High Impact** | **✔ RFP Bias & Quality Scoring**  <br> **✔ Clause Flagging & Fallback Mapping**  <br> **✔ Probity Audit‑Trail Export**  <br> **✔ Trust Signal Validator (SOC2, DPA)** | SME Nudging inside Oracle Fusion  <br> Auto PO / Contract Sync |
| **Low Impact** | ESG Intake (Lite)  <br> Renewal Alerts | TCO Simulator  <br> Deployment Friction Estimator |

**MVP = green‑box features (top‑left).** Everything else is phase‑2 or cut.

---

## 5  MVP Scope (Day‑0)  <a id="mvp-scope"></a>
### Features Included
- **Secure Doc Upload** (PDF & DOCX)
- **Bias & Quality Scoring** (RFP text analysis)
- **Clause Flagging + Fallback Suggestions** (UCT‑aware)
- **Trust Signal Validator** (SOC2, CPS234, DPA evidence checklist)
- **Probity Audit Log Generator** (conflicts, approvals, timestamps)
- **Single Trust Report Export** (PDF & JSON)

### **Non-Functional Requirements (revised)**
| Area | Control | Audit Evidence |
|------|---------|----------------|
| **Encryption** | TLS 1.2+ in transit; AES-256 at rest | AWS KMS keys, cipher suites |
| **RBAC** | Role-based scopes (Admin, Legal, Procurement, Read-only) | IAM policy screenshots |
| **Audit Logging** | Immutable append-only logs for all user/system actions | CloudTrail → SIEM exports |
| **SSO** | Azure AD with MFA enforced | SAML assertion logs |
| **Data Isolation** | Per-tenant row-level security | Postgres RLS config |
| **Backup / DR** | Encrypted daily snapshots, 30-day retention | Backup success logs |
| **Processing SLA** | < 5 min on 25 MB bundle | Perf-test report |

---

## 6  Architecture & Integrations  <a id="architecture"></a>

| Layer | Tech Choice | Compliance Hooks |
|-------|------------|------------------|
| **Ingress** | Pre-signed S3 (Vercel Blob dev) | Virus scan (Lambda), size quota |
| **Processing** | GPT-4o-mini + rule engine | PII redaction filter, job-level audit ID |
| **Storage** | PostgreSQL (via Supabase) | RLS, AES-256, daily snapshots |
| **Auth** | Azure-AD SSO (OIDC) | MFA required, SCIM for off-boarding |
| **Audit Log** | CloudTrail + OpenTelemetry | Forwarded to SIEM (Elastic) |
| **Export** | PDFKit + JSON API | Signed checksum & timestamp |
| **Secrets** | AWS Secrets Manager | Automatic rotation 90 days |

> **Design rule:** any new micro-service **must** implement (a) OIDC auth, (b) structured JSON audit events, (c) encryption at rest, or it fails code review.
> **Future‑proofing**: All domain logic behind a **GraphQL API**, making Oracle Fusion / Ironclad adapters thin.

---

## 7  Pricing Hypotheses  <a id="pricing"></a>
| Package | Target Persona | Metric | Trial | Anchor Price* |
|---------|----------------|--------|-------|---------------|
| **Core** | Olivia | Active RFPs/mo | 30‑day pilot | US$50–70 k /yr |
| **Compliance Pack** | Marcus | Legal seats | Bundled in pilot | +US$15 k /yr |
| **Advisor Workspace** | Strategic consultants | Free \U0001F30C  | N/A | Upsell to Core via referral |

_\* Pricing subject to pilot feedback_

---


## 8  Milestones & Timeline  <a id="timeline"></a>

| Week | Deliverable |
|------|-------------|
| **W1** | Secure upload + clause engine (manual fallback list) |
| **W2** | Bias scoring + Trust Report v0; run 5 real vendor bundles |
| **W3** | Audit-log export + PDF styling; **SOC 2 readiness checklist completed** |
| **W4** | SSO hardening, onboarding scripts, pricing test with 3 logos |
| **M-3** | **SOC 2 Type I audit sign-off (narrow scope)** |
| **M-9** | **SOC 2 Type II report** + ISO 27001 gap-fit completed |

---

## 9  KPIs & Success Metrics  <a id="kpis"></a>
- **Cycle‑time saved**: baseline vs. Trust‑Layer flow (target ≥ 15 hrs per RFP)  
- **Clause Risk Coverage**: % high‑risk clauses auto‑flagged (target ≥ 90 %)  
- **Probity Retrieval Time**: time to surface audit evidence (target < 5 min)  
- **Pilot Conversion Rate**: ≥ 40 % of pilots convert to paid Core

Add two compliance KPIs:  
- **SOC 2 Control Coverage**: % of scoped controls automated (target ≥ 85 %)  
- **Audit Finding Rate**: high-severity findings per audit (target = 0)
---

## 10  UX Principles  <a id="ux-principles"></a>
1. **One screen → one decision.**  
2. **No dashboards until value proven.**  
3. **Export first; integrate later.**  
4. **Ask only what AI cannot infer.**

---

## 11  Out‑of‑Scope / Non‑Goals  <a id="non-goals"></a>
- Full RFP authoring toolkit  
- Sales enablement or CRM modules  
- Deployment friction estimator (phase 2)  
- Deep Oracle Fusion sync (phase 2)
- **PCI-DSS** certification (not handling card data)  
- Real-time continuous control monitoring (phase 2)  

---

## 12  Future Roadmap  <a id="future-roadmap"></a>
1. **Oracle Fusion Adapter** – auto‑create sourcing events & contracts.  
2. **SME Nudging Engine** – in‑tool task routing & SLA timers.  
3. **ESG Dashboard** – vendor emissions / DEI evidence tracking.  
4. **TCO Simulator** – discount realism & hidden cost heatmaps.  
5. **Deployment Friction Estimator** – stack integration risk scoring.
6. **6. Continuous Compliance Dashboard (SOC 2 drift alerts)**

## 13  Security & Compliance Foundations  <a id="security-compliance"></a>

| Domain | Baseline Requirement | Owner | Tooling |
|--------|---------------------|-------|---------|
| **Governance** | Maintain ISMS-lite (policies, risk register, vendor list) | CISO (fractional) | Notion → Vanta |
| **Access Control** | SSO + MFA, least-privilege roles, SCIM de-provisioning | Eng | Azure AD, Terraform |
| **Data Protection** | AES-256 at rest, TLS 1.2+ in transit, KMS key-ring per env | Eng | AWS KMS |
| **Change Mgmt** | PR review, auto CI security tests, env separation (dev / staging / prod) | Eng | GitHub CI, Snyk |
| **Audit Logging** | Centralised, immutable, 90-day searchable | Eng | CloudTrail, OpenTelemetry |
| **Incident Response** | 24 h triage, 72 h disclosure (GDPR), post-mortem SLAs | Ops | PagerDuty, StatusPage |
| **Business Continuity** | RPO ≤ 1 h, RTO ≤ 4 h | Ops | AWS Backup, Cross-Region DR |
| **Vendor Risk** | SOC 2/ISO evidence on file; annual reviews | Compliance | Vanta VRM |
| **Certification Path** | SOC 2 Type I (M-3) → SOC 2 Type II (M-9) → ISO 27001 (Yr 2) | Exec | External auditor |

> **Gate policy:** no major release exits staging until **all associated controls** are met and logged in Vanta.

---

> **Owner**: Product (PM) ·  **Doc status**: Living – PRs via `/docs/product_spec_v3_0.md`
