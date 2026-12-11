# Phase 3D/3E/3F Quick Reference
**SKS Inspection Plan → Execution → LIR Report**

---

## Quick Start (5 Steps)

```bash
# 1. Create inspection plan
POST /api/sks/workspaces/{workspaceId}/inspection-plans
{ "title": "IP-001", "planNumber": "IP-001", "revision": "A", "status": "DRAFT" }

# 2. Add items to plan
POST /api/sks/workspaces/{workspaceId}/inspection-plans/{planId}/items
{ "sequence": 1, "specification": "25.4", "upperTolerance": 0.1, "lowerTolerance": 0.1 }

# 3. Approve plan
POST /api/sks/workspaces/{workspaceId}/inspection-plans/{planId}/review
{ "action": "approve", "comment": "Verified" }

# 4. Start inspection run
POST /api/sks/workspaces/{workspaceId}/inspection-execution
{ "planId": "{planId}", "runNumber": "RUN-001", "inspectorName": "John" }

# 5. Record observations
POST /api/sks/workspaces/{workspaceId}/inspection-execution/{runId}/observations
{ "planItemId": "{itemId}", "sampleIndex": 1, "actualValue": "25.42" }
```

---

## Plan Status Flow

```
DRAFT → IN_REVIEW → APPROVED ✓
                   → REJECTED ✗
                   → SUPERSEDED (new revision)
```

---

## Evaluation Logic

| Condition | Status | Action |
|-----------|--------|--------|
| No measurement | `PENDING` | Record value |
| Missing spec/tolerance | `UNRESOLVED_CRITERIA` | Fix plan |
| Within tolerance | `PASS` ✓ | Accept |
| Outside tolerance | `FAIL` ✗ | Rework or correct |

**Formula:**
```
PASS if: nominal - lower ≤ actual ≤ nominal + upper
FAIL otherwise
```

---

## Role Permissions

| Action | ADMIN | ENGINEER | INSPECTOR | VIEWER |
|--------|-------|----------|-----------|--------|
| Create/approve plan | ✓ | ✓ | ✗ | ✗ |
| Record observations | ✓ | ✓ | ✓ | ✗ |
| Correct observations | ✓ | ✓ | ✗ | ✗ |
| View APPROVED plans | ✓ | ✓ | ✓ | ✓ |
| View DRAFT plans | ✓ | ✓ | ✗ | ✗ |

---

## Common Patterns

### Create Complete Plan

```javascript
// 1. Create plan
const plan = await api.post('/sks/workspaces/xxx/inspection-plans', {
  title: 'First Article Inspection',
  planNumber: 'IP-001',
  revision: 'A',
  status: 'DRAFT'
});

// 2. Add multiple items
const items = [
  { sequence: 1, specification: '25.4', upperTolerance: 0.1, lowerTolerance: 0.1 },
  { sequence: 2, specification: '10.0', upperTolerance: 0.05, lowerTolerance: 0.05 },
  { sequence: 3, specification: '90', upperTolerance: 1, lowerTolerance: 1 }
];

for (const item of items) {
  await api.post(`/sks/workspaces/xxx/inspection-plans/${plan.id}/items`, item);
}

// 3. Submit for review
await api.post(`/sks/workspaces/xxx/inspection-plans/${plan.id}/review`, {
  action: 'submit'
});

// 4. Approve
await api.post(`/sks/workspaces/xxx/inspection-plans/${plan.id}/review`, {
  action: 'approve',
  comment: 'Specifications verified'
});
```

---

### Complete Inspection Run

```javascript
// 1. Start run
const run = await api.post('/sks/workspaces/xxx/inspection-execution', {
  planId: 'approved-plan-id',
  runNumber: 'RUN-001',
  inspectorName: 'John Smith',
  equipmentUsed: 'Caliper #12345'
});

// 2. Record observations for all plan items
const observations = [
  { planItemId: 'item-1', sampleIndex: 1, actualValue: '25.42' },
  { planItemId: 'item-1', sampleIndex: 2, actualValue: '25.38' },
  { planItemId: 'item-2', sampleIndex: 1, actualValue: '10.03' }
];

for (const obs of observations) {
  await api.post(
    `/sks/workspaces/xxx/inspection-execution/${run.id}/observations`,
    obs
  );
}

// 3. Submit run
await api.post(`/sks/workspaces/xxx/inspection-execution/${run.id}/submit`, {
  completionNotes: 'All measurements within tolerance'
});
```

---

### Create LIR Report

```javascript
// Create report from approved plan and submitted run
const report = await api.post('/sks/workspaces/xxx/lir-reports', {
  planId: 'approved-plan-id',
  executionRunId: 'submitted-run-id',
  reportNumber: 'LIR-001'
});

// Status will be PENDING_TEMPLATE until official template is configured
console.log(report.status); // "PENDING_TEMPLATE"
console.log(report.metadata.readinessCheck); // Validation results
```

---

### Correct Observation

```javascript
// ENGINEER/ADMIN only, with detailed reason
await api.post(
  '/sks/workspaces/xxx/inspection-execution/run-id/observations/obs-id/correct',
  {
    correctedValue: '25.40',
    correctionReason: 'Original measurement was transcription error. Verified against log.'
  }
);

// Original observation preserved in audit trail
// New correction record created with new evaluation
```

---

## Error Codes

| Code | Error | Solution |
|------|-------|----------|
| 400 | Missing required fields | Check request body |
| 403 | Access denied | Verify role permissions |
| 404 | Plan/Run not found | Check IDs |
| 404 | Approved plan not found | Approve plan first |
| 409 | Template not configured | Wait for template setup |

---

## Data Model Summary

```
SksWorkspace
  ├─ InspectionPlan (Phase 3D)
  │   ├─ InspectionPlanItem[]
  │   └─ InspectionPlanReview[]
  │
  ├─ InspectionExecutionRun (Phase 3E)
  │   └─ InspectionObservation[]
  │       └─ InspectionObservationCorrection[]
  │
  └─ SksLirReport (Phase 3F)
```

---

## UI Navigation

1. Go to **SKS Inspection Workspace** (`/sks`)
2. Select or create a session
3. Click phase tabs:
   - **Step 3: Inspection Plan** ← Create/approve plans
   - **Step 4: Inspection Entry** ← Record observations
   - **Step 5: SKS LIR Report** ← Generate reports

---

## Important Notes

✓ **Plans are immutable** - Create new revision to modify  
✓ **Only APPROVED plans** can be used for inspection  
✓ **Corrections preserve history** - Original never changed  
✓ **Missing tolerance ≠ zero** - System returns UNRESOLVED  
✓ **LIR template required** - Reports stay PENDING_TEMPLATE until configured  

---

## Testing

```bash
# Backend tests (30/30 passing)
cd backend
node --test tests/*.test.cjs

# Frontend build
cd frontend
npm run build
```

---

## Full Documentation

- **Detailed Guide:** `docs/PHASE_3DEF_USER_GUIDE.md`
- **Phase 3C:** `docs/PHASE_3C_QUICK_REFERENCE.md`
- **Implementation:** `docs/PHASE_3C_IMPLEMENTATION_COMPLETE.md`
