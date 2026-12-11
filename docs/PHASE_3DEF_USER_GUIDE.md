# Phase 3D/3E/3F User Guide
## SKS Inspection Plan, Execution & LIR Reporting

**Last Updated:** December 11, 2026  
**Version:** Phase 3F Complete

---

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Phase 3D: Inspection Plan](#phase-3d-inspection-plan)
4. [Phase 3E: Inspection Execution](#phase-3e-inspection-execution)
5. [Phase 3F: SKS LIR Report](#phase-3f-sks-lir-report)
6. [Role-Based Access](#role-based-access)
7. [API Reference](#api-reference)
8. [Troubleshooting](#troubleshooting)

---

## Overview

Phases 3D, 3E, and 3F complete the SKS inspection workflow by adding controlled inspection planning, actual observation recording, and official LIR report generation.

**Workflow Sequence:**
```
Phase 3A/3B: Engineering Analysis
    ↓
Phase 3C: Characteristic Mapping
    ↓
Phase 3D: Inspection Plan (Create & Approve)
    ↓
Phase 3E: Inspection Execution (Record Observations)
    ↓
Phase 3F: SKS LIR Report (Generate Official Report)
```

**Key Principles:**
- ✓ Only APPROVED plans can be used for inspection
- ✓ Plans are immutable snapshots (revisions create new plans)
- ✓ Observations are evaluated deterministically (PASS/FAIL/PENDING/UNRESOLVED)
- ✓ Corrections require reasons and preserve audit history
- ✓ LIR reports require official template configuration

---

## Prerequisites

### Required Prior Steps

Before using Phase 3D/3E/3F, you must complete:

1. **Register/Login** with appropriate role (ENGINEER, ADMIN, or INSPECTOR)
2. **Upload a drawing** (Phase 1)
3. **Create an SKS workspace** from an inspection session (Phase 3A)
4. **(Optional) Run engineering analysis** to detect characteristics (Phase 3B)
5. **(Optional) Create characteristic mappings** for nomenclature (Phase 3C)

### Access the SKS Workspace

1. Navigate to **SKS Inspection Workspace** from the sidebar
2. Select an existing session OR create a new one:
   - Choose a drawing
   - Enter part details (Part #, Name, Revision, Batch)
   - Click "Start Workspace"

You should see the phase navigation bar with 6 steps:
- Step 1: Engineering Analysis
- Step 2: Characteristic Mapping
- **Step 3: Inspection Plan** ← Phase 3D
- **Step 4: Inspection Entry** ← Phase 3E
- **Step 5: SKS LIR Report** ← Phase 3F
- Step 6: History

---

## Phase 3D: Inspection Plan

### Purpose

Create a controlled, approved inspection plan that defines WHAT to inspect and HOW to measure it. Plans are immutable snapshots that ensure traceability.

### Who Can Access

- **ADMIN/ENGINEER:** Create, modify, approve, and view all plans
- **INSPECTOR:** View APPROVED plans only
- **VIEWER:** Read-only access to approved plans

---

### 3D.1: Create an Inspection Plan

**Via API (Backend):**

```bash
POST /api/sks/workspaces/{workspaceId}/inspection-plans
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "First Article Inspection Plan",
  "planNumber": "IP-001",
  "revision": "A",
  "status": "DRAFT",
  "description": "Initial inspection plan for SKS-075-271 Rev A"
}
```

**Response:**
```json
{
  "plan": {
    "id": "uuid-plan-1",
    "sksWorkspaceId": "uuid-workspace",
    "title": "First Article Inspection Plan",
    "planNumber": "IP-001",
    "revision": "A",
    "status": "DRAFT",
    "createdAt": "2026-12-11T...",
    "createdById": "uuid-user",
    "_count": { "items": 0 }
  }
}
```

**Current UI State:**
- Frontend displays plan list with "New Plan" button
- Clicking "New Plan" is currently a placeholder (full CRUD modal deferred)
- Use API directly until modal is implemented

---

### 3D.2: Add Items to Plan

Add inspection characteristics to the plan. Each item references either:
- A `characteristicId` (from Phase 3C mappings)
- A `characteristicMappingId` (linking nomenclature to drawing evidence)

**Via API:**

```bash
POST /api/sks/workspaces/{workspaceId}/inspection-plans/{planId}/items
Authorization: Bearer <token>
Content-Type: application/json

{
  "characteristicId": "uuid-char-1",
  "characteristicMappingId": "uuid-mapping-1",
  "sequence": 1,
  "specification": "25.4",
  "upperTolerance": 0.1,
  "lowerTolerance": 0.1,
  "unit": "mm",
  "inspectionMethod": "CALIPER",
  "sampleSize": 5,
  "acceptanceCriteria": "All samples within tolerance"
}
```

**Field Descriptions:**

| Field | Required | Description |
|-------|----------|-------------|
| `characteristicId` | Optional | Reference to SKS characteristic |
| `characteristicMappingId` | Optional | Reference to nomenclature mapping |
| `sequence` | Yes | Display order (1, 2, 3...) |
| `specification` | Optional | Nominal value (e.g., "25.4") |
| `upperTolerance` | Optional | Plus tolerance (e.g., 0.1) |
| `lowerTolerance` | Optional | Minus tolerance (e.g., 0.1) |
| `unit` | Optional | Measurement unit ("mm", "in", etc.) |
| `inspectionMethod` | Optional | How to measure ("CALIPER", "CMM", etc.) |
| `sampleSize` | Optional | Number of samples required |
| `acceptanceCriteria` | Optional | Pass/fail criteria description |

**Important:**
- Items with `characteristicId` preserve soft-deleted characteristic data
- Items with `characteristicMappingId` preserve soft-deleted mapping data
- Historical records remain accessible even after source deletion

---

### 3D.3: Review and Approve Plan

**Status Workflow:**

```
DRAFT → IN_REVIEW → APPROVED
                   ↘ REJECTED
                   ↘ SUPERSEDED (if newer revision exists)
```

**Submit for Review:**

```bash
POST /api/sks/workspaces/{workspaceId}/inspection-plans/{planId}/review
Authorization: Bearer <token>
Content-Type: application/json

{
  "action": "submit"
}
```

**Approve a Plan:**

```bash
POST /api/sks/workspaces/{workspaceId}/inspection-plans/{planId}/review
Authorization: Bearer <token>
Content-Type: application/json

{
  "action": "approve",
  "comment": "Specifications verified against drawing. Measurement methods appropriate."
}
```

**Reject a Plan:**

```bash
POST /api/sks/workspaces/{workspaceId}/inspection-plans/{planId}/review
Authorization: Bearer <token>
Content-Type: application/json

{
  "action": "reject",
  "comment": "Tolerance on item 3 incorrect. Should be ±0.05mm not ±0.1mm."
}
```

**Review Actions:**

| Action | From Status | To Status | Who Can Execute |
|--------|-------------|-----------|-----------------|
| `submit` | DRAFT | IN_REVIEW | ENGINEER/ADMIN |
| `approve` | IN_REVIEW | APPROVED | ENGINEER/ADMIN |
| `reject` | IN_REVIEW | REJECTED | ENGINEER/ADMIN |
| `supersede` | APPROVED | SUPERSEDED | ENGINEER/ADMIN (when creating new revision) |

**UI Display:**
- Plans show status badges (green=APPROVED, gray=DRAFT, yellow=IN_REVIEW)
- Item count displayed for each plan
- INSPECTOR users only see APPROVED plans

---

### 3D.4: View Plans

**List All Plans:**

```bash
GET /api/sks/workspaces/{workspaceId}/inspection-plans
Authorization: Bearer <token>
```

**Get Specific Plan with Items:**

```bash
GET /api/sks/workspaces/{workspaceId}/inspection-plans/{planId}
Authorization: Bearer <token>
```

**Response includes:**
- Plan metadata (title, number, revision, status)
- All plan items with specifications
- Review history
- Item counts

---

### 3D.5: Modify Plans (Revisions)

**Plans are immutable after approval.** To make changes:

1. Create a new plan with incremented revision (Rev B, Rev C, etc.)
2. Copy items from the previous plan
3. Make necessary modifications
4. Submit new plan for approval
5. Original plan status changes to SUPERSEDED

**Example:**

```bash
# Create new revision
POST /api/sks/workspaces/{workspaceId}/inspection-plans
{
  "title": "First Article Inspection Plan",
  "planNumber": "IP-001",
  "revision": "B",
  "supersededById": "uuid-plan-rev-a",
  "status": "DRAFT"
}

# Add items (copied and modified from Rev A)
POST /api/sks/workspaces/{workspaceId}/inspection-plans/{newPlanId}/items
{...}

# Submit for approval
POST /api/sks/workspaces/{workspaceId}/inspection-plans/{newPlanId}/review
{ "action": "submit" }
```

---

## Phase 3E: Inspection Execution

### Purpose

Record actual inspection observations and evaluate them against the approved plan. Observations are deterministically evaluated as PASS, FAIL, PENDING, or UNRESOLVED_CRITERIA.

### Who Can Access

- **ADMIN/ENGINEER:** Start runs, record observations, make corrections, view all runs
- **INSPECTOR:** Start runs, record observations, view own runs
- **VIEWER:** View completed runs (read-only)

---

### 3E.1: Start an Inspection Run

**Prerequisites:**
- Must have an APPROVED inspection plan

**Via API:**

```bash
POST /api/sks/workspaces/{workspaceId}/inspection-execution
Authorization: Bearer <token>
Content-Type: application/json

{
  "planId": "uuid-plan-approved",
  "runNumber": "RUN-001",
  "inspectorName": "John Smith",
  "equipmentUsed": "Mitutoyo Caliper #12345",
  "environmentalConditions": "Temperature: 20°C, Humidity: 45%"
}
```

**Response:**
```json
{
  "run": {
    "id": "uuid-run-1",
    "sksWorkspaceId": "uuid-workspace",
    "planId": "uuid-plan-approved",
    "runNumber": "RUN-001",
    "status": "IN_PROGRESS",
    "inspectorName": "John Smith",
    "startedAt": "2026-12-11T10:00:00Z",
    "_count": { "observations": 0 }
  }
}
```

**Run Statuses:**
- `IN_PROGRESS` - Currently recording observations
- `SUBMITTED` - Completed and submitted for review
- `COMPLETED` - Final approved status

---

### 3E.2: Record Observations

For each plan item, record the actual measured value.

**Via API:**

```bash
POST /api/sks/workspaces/{workspaceId}/inspection-execution/{runId}/observations
Authorization: Bearer <token>
Content-Type: application/json

{
  "planItemId": "uuid-item-1",
  "sampleIndex": 1,
  "actualValue": "25.42",
  "notes": "Measured at center of feature"
}
```

**Automatic Evaluation:**

The system automatically evaluates the observation:

```javascript
// Evaluation Logic
if (actualValue is null) → PENDING
if (specification or tolerance is missing) → UNRESOLVED_CRITERIA
if (actualValue within [nominal - lower, nominal + upper]) → PASS
if (actualValue outside tolerance) → FAIL
```

**Response:**
```json
{
  "observation": {
    "id": "uuid-obs-1",
    "executionRunId": "uuid-run-1",
    "planItemId": "uuid-item-1",
    "sampleIndex": 1,
    "actualValue": "25.42",
    "actualNumeric": 25.42,
    "evaluationStatus": "PASS",
    "evaluationReason": "Within tolerance",
    "recordedAt": "2026-12-11T10:15:00Z",
    "recordedById": "uuid-inspector"
  }
}
```

**Evaluation Statuses:**

| Status | Meaning | When Applied |
|--------|---------|--------------|
| `PASS` | Measurement within tolerance | `nominal - lower ≤ actual ≤ nominal + upper` |
| `FAIL` | Measurement outside tolerance | `actual < nominal - lower` OR `actual > nominal + upper` |
| `PENDING` | No measurement recorded yet | `actualValue` is null |
| `UNRESOLVED_CRITERIA` | Cannot evaluate | Missing specification or tolerance |

**Important:**
- System NEVER treats missing tolerance as zero
- Empty specification = UNRESOLVED_CRITERIA, not auto-pass
- Evaluation is deterministic and repeatable

---

### 3E.3: Record Multiple Samples

If a plan item requires `sampleSize: 5`, record 5 observations:

```bash
# Sample 1
POST .../observations { "planItemId": "...", "sampleIndex": 1, "actualValue": "25.42" }

# Sample 2
POST .../observations { "planItemId": "...", "sampleIndex": 2, "actualValue": "25.38" }

# Sample 3
POST .../observations { "planItemId": "...", "sampleIndex": 3, "actualValue": "25.45" }

# ... etc
```

Each sample is evaluated independently.

---

### 3E.4: Submit Inspection Run

When all observations are recorded:

```bash
POST /api/sks/workspaces/{workspaceId}/inspection-execution/{runId}/submit
Authorization: Bearer <token>
Content-Type: application/json

{
  "completionNotes": "All 25 characteristics measured. 2 samples out of tolerance on feature #7."
}
```

**Run status changes:**
- `IN_PROGRESS` → `SUBMITTED`

**Validation checks:**
- All plan items have at least one observation
- Required sample counts met
- No PENDING evaluations remaining (optional warning)

---

### 3E.5: Correct Observations (Post-Submission)

If an error is discovered after submission, authorized users can create corrections.

**Prerequisites:**
- Must be ENGINEER or ADMIN
- Requires detailed reason (minimum 10 characters)

**Via API:**

```bash
POST /api/sks/workspaces/{workspaceId}/inspection-execution/{runId}/observations/{observationId}/correct
Authorization: Bearer <token>
Content-Type: application/json

{
  "correctedValue": "25.40",
  "correctionReason": "Original measurement was transcription error. Verified against inspection log."
}
```

**What Happens:**
1. Original observation remains unchanged (audit trail)
2. New `InspectionObservationCorrection` record created
3. Correction is re-evaluated automatically
4. Full history preserved:
   - Original value and status
   - Corrected value and status
   - Who corrected it and when
   - Why it was corrected

**Response:**
```json
{
  "correction": {
    "id": "uuid-correction-1",
    "observationId": "uuid-obs-1",
    "correctedValue": "25.40",
    "correctedNumeric": 25.40,
    "correctedStatus": "PASS",
    "previousValue": "25.42",
    "previousStatus": "PASS",
    "correctionReason": "Original measurement was transcription error...",
    "correctedById": "uuid-engineer",
    "correctedAt": "2026-12-11T14:30:00Z"
  }
}
```

**Audit Trail:**
```
Observation #123
├─ Original: 25.42 (PASS) by Inspector at 10:15 AM
└─ Correction: 25.40 (PASS) by Engineer at 2:30 PM
   Reason: "Original measurement was transcription error..."
```

---

### 3E.6: View Execution Runs

**List All Runs:**

```bash
GET /api/sks/workspaces/{workspaceId}/inspection-execution
Authorization: Bearer <token>
```

**Get Specific Run with Observations:**

```bash
GET /api/sks/workspaces/{workspaceId}/inspection-execution/{runId}
Authorization: Bearer <token>
```

**Response includes:**
- Run metadata (number, inspector, equipment)
- Associated plan details
- All observations with evaluations
- Correction history
- Status summary (pass/fail counts)

**UI Display:**
- Run list with status badges
- Observation counts per run
- Plan reference (number and revision)

---

## Phase 3F: SKS LIR Report

### Purpose

Generate official SKS Layout Inspection Report (LIR) from the approved plan and actual observations.

### Who Can Access

- **ADMIN/ENGINEER:** Create and download LIR reports
- **INSPECTOR/VIEWER:** View report metadata only

---

### 3F.1: Create LIR Report

**Prerequisites:**
- Must have an APPROVED inspection plan
- Must have a SUBMITTED execution run with observations

**Via API:**

```bash
POST /api/sks/workspaces/{workspaceId}/lir-reports
Authorization: Bearer <token>
Content-Type: application/json

{
  "planId": "uuid-plan-approved",
  "executionRunId": "uuid-run-submitted",
  "reportNumber": "LIR-001"
}
```

**Automatic Validation:**

The system validates readiness:
- ✓ Plan is APPROVED
- ✓ Run is SUBMITTED or COMPLETED
- ✓ All plan items have observations
- ✓ No UNRESOLVED_CRITERIA evaluations
- ⚠ Flags failed measurements

**Response:**
```json
{
  "report": {
    "id": "uuid-report-1",
    "sksWorkspaceId": "uuid-workspace",
    "planId": "uuid-plan",
    "executionRunId": "uuid-run",
    "reportNumber": "LIR-001",
    "status": "PENDING_TEMPLATE",
    "metadata": {
      "readinessCheck": {
        "allItemsHaveObservations": true,
        "unresolvedCriteriaCount": 0,
        "failedMeasurementCount": 2,
        "pendingMeasurementCount": 0,
        "warnings": ["2 measurements failed tolerance"]
      }
    },
    "generatedAt": "2026-12-11T15:00:00Z",
    "generatedById": "uuid-engineer"
  }
}
```

---

### 3F.2: Report Status - PENDING_TEMPLATE

**Current Limitation:**

The official SKS LIR Excel template has NOT been configured yet. All reports are created with status `PENDING_TEMPLATE`.

**What This Means:**
- ✓ Report metadata is stored
- ✓ Validation checks are performed
- ✓ All data is ready
- ✗ Excel file generation is blocked
- ✗ Download returns error message

**UI Display:**
- Amber warning banner: "Official SKS LIR Template Required"
- Report list shows `PENDING_TEMPLATE` status badge
- Explains infrastructure is ready, waiting for template

---

### 3F.3: Configure Official Template (Future)

**When you receive the official SKS LIR workbook template:**

1. Place the template file in a designated directory:
   ```
   backend/templates/sks-lir-template.xlsx
   ```

2. Update configuration (environment variable or config file):
   ```env
   SKS_LIR_TEMPLATE_PATH=./templates/sks-lir-template.xlsx
   ```

3. Update `sksLirReportController.ts` to:
   - Load the template
   - Populate cells with plan and observation data
   - Change report status from `PENDING_TEMPLATE` to `GENERATED`
   - Serve the populated workbook

4. Reports will then generate successfully

**Template Requirements:**
- Must be Excel format (.xlsx)
- Should have defined cell ranges for:
  - Part information (number, name, revision, batch)
  - Characteristic list (specification, tolerance, method)
  - Observation results (actual values, pass/fail status)
  - Inspector signature and date
  - Approval signatures

---

### 3F.4: Download Report (When Template Configured)

**Via API:**

```bash
GET /api/sks/workspaces/{workspaceId}/lir-reports/{reportId}/download
Authorization: Bearer <token>
```

**Current Response (Template Not Configured):**
```json
{
  "error": "Official SKS LIR template not configured. Report cannot be generated."
}
```

**Future Response (Template Configured):**
- Content-Type: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- Content-Disposition: `attachment; filename="SKS_LIR_001.xlsx"`
- Binary Excel file download

---

### 3F.5: View Reports

**List All Reports:**

```bash
GET /api/sks/workspaces/{workspaceId}/lir-reports
Authorization: Bearer <token>
```

**Get Specific Report:**

```bash
GET /api/sks/workspaces/{workspaceId}/lir-reports/{reportId}
Authorization: Bearer <token>
```

**Response includes:**
- Report metadata (number, status)
- Associated plan and run details
- Validation metadata (readiness checks)
- Generation timestamp and user

---

## Role-Based Access

### Permission Matrix

| Feature | ADMIN | ENGINEER | INSPECTOR | VIEWER |
|---------|-------|----------|-----------|--------|
| **Phase 3D: Inspection Plan** |
| Create plan | ✓ | ✓ | ✗ | ✗ |
| Add/delete items | ✓ | ✓ | ✗ | ✗ |
| Submit for review | ✓ | ✓ | ✗ | ✗ |
| Approve/reject plan | ✓ | ✓ | ✗ | ✗ |
| View DRAFT plans | ✓ | ✓ | ✗ | ✗ |
| View APPROVED plans | ✓ | ✓ | ✓ | ✓ |
| **Phase 3E: Inspection Execution** |
| Start run | ✓ | ✓ | ✓ | ✗ |
| Record observations | ✓ | ✓ | ✓ | ✗ |
| Submit run | ✓ | ✓ | ✓ | ✗ |
| Correct observations | ✓ | ✓ | ✗ | ✗ |
| View all runs | ✓ | ✓ | ✓ | ✓ |
| **Phase 3F: SKS LIR Report** |
| Create report | ✓ | ✓ | ✗ | ✗ |
| Download report | ✓ | ✓ | ✗ | ✗ |
| View report list | ✓ | ✓ | ✓ | ✓ |

### Workspace Isolation

**All endpoints enforce workspace access:**
- Users can only access workspaces for sessions they're registered to
- Cross-workspace access is blocked (403 Forbidden)
- Uses existing `canAccessSksSession()` authorization

---

## API Reference

### Base URL
```
http://localhost:5001/api
```

### Authentication
All endpoints require JWT token:
```
Authorization: Bearer <token>
```

### Phase 3D Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/sks/workspaces/{workspaceId}/inspection-plans` | Create plan |
| GET | `/sks/workspaces/{workspaceId}/inspection-plans` | List plans |
| GET | `/sks/workspaces/{workspaceId}/inspection-plans/{planId}` | Get plan details |
| POST | `/sks/workspaces/{workspaceId}/inspection-plans/{planId}/items` | Add item |
| DELETE | `/sks/workspaces/{workspaceId}/inspection-plans/{planId}/items/{itemId}` | Delete item |
| POST | `/sks/workspaces/{workspaceId}/inspection-plans/{planId}/review` | Submit/approve/reject |

### Phase 3E Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/sks/workspaces/{workspaceId}/inspection-execution` | Start run |
| GET | `/sks/workspaces/{workspaceId}/inspection-execution` | List runs |
| GET | `/sks/workspaces/{workspaceId}/inspection-execution/{runId}` | Get run details |
| POST | `/sks/workspaces/{workspaceId}/inspection-execution/{runId}/observations` | Record observation |
| POST | `/sks/workspaces/{workspaceId}/inspection-execution/{runId}/submit` | Submit run |
| POST | `/sks/workspaces/{workspaceId}/inspection-execution/{runId}/observations/{observationId}/correct` | Correct observation |

### Phase 3F Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/sks/workspaces/{workspaceId}/lir-reports` | Create report |
| GET | `/sks/workspaces/{workspaceId}/lir-reports` | List reports |
| GET | `/sks/workspaces/{workspaceId}/lir-reports/{reportId}` | Get report details |
| GET | `/sks/workspaces/{workspaceId}/lir-reports/{reportId}/download` | Download Excel |

---

## Troubleshooting

### Cannot Create Inspection Plan

**Problem:** 403 Forbidden when trying to create a plan

**Solutions:**
- ✓ Verify you're logged in as ENGINEER or ADMIN
- ✓ Check you have access to the workspace (registered to session)
- ✓ Ensure workspaceId is correct

### Cannot Start Inspection Run

**Problem:** 404 "Approved plan not found"

**Solutions:**
- ✓ Verify the plan status is APPROVED (not DRAFT or IN_REVIEW)
- ✓ Check planId is correct
- ✓ Ensure you have access to the workspace

### Observation Shows UNRESOLVED_CRITERIA

**Problem:** Measurement recorded but status is UNRESOLVED_CRITERIA

**Root Cause:**
- Plan item is missing `specification`, `upperTolerance`, or `lowerTolerance`

**Solutions:**
1. Create a new plan revision (Rev B) with correct tolerances
2. Approve the new plan
3. Start a new inspection run using the corrected plan

### Cannot Download LIR Report

**Problem:** 409 error "Official SKS LIR template not configured"

**Root Cause:**
- Official template file not yet provided/configured

**Solutions:**
- Contact system administrator for template configuration
- Wait for Phase 3F template integration
- Use validation metadata to verify data completeness in the meantime

### "Coming Soon" Still Shows

**Problem:** Phase 3D/3E/3F still shows placeholder content

**Solutions:**
1. Clear browser cache and reload
2. Rebuild frontend: `cd frontend && npm run build`
3. Restart frontend dev server
4. Verify you're on the correct branch (`feature/sks-engineering-persistence`)

---

## Next Steps

After completing Phase 3D/3E/3F:

1. **Provide Official LIR Template**
   - Excel workbook with defined cell structure
   - Coordinate with engineering team on template format

2. **Build Full CRUD UI**
   - Plan creation modal
   - Item management interface
   - Observation recording forms
   - Report generation wizard

3. **Add Advanced Features**
   - Batch inspection (multiple runs)
   - Statistical analysis (Cpk, Ppk)
   - Trend charts
   - Automated notifications

4. **Phase 3G: History**
   - Already implemented
   - Full audit trail of all phases

---

## Support

**Documentation:**
- Phase 3A/3B: `docs/PHASE_3B_ENGINEERING_ANALYSIS.md`
- Phase 3C: `docs/PHASE_3C_QUICK_REFERENCE.md`
- This Guide: `docs/PHASE_3DEF_USER_GUIDE.md`

**Code References:**
- Backend Controllers: `backend/src/controllers/inspection*.ts`
- Frontend Pages: `frontend/src/pages/Inspection*.tsx`
- Database Schema: `backend/prisma/schema.prisma`

**Testing:**
- All tests passing: 30/30 (100%)
- Run tests: `cd backend && node --test tests/*.test.cjs`

---

**End of Guide**
