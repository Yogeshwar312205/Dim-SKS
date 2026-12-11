# API Changes Reference

## Overview
This document details the exact API request/response changes made to fix the inspection plan and execution issues.

---

## 1. Add Inspection Plan Item

### Endpoint
```
POST /api/sks/workspaces/:workspaceId/inspection-plans/:id/items
```

### Request Body - BEFORE (Broken)
```json
{
  "characteristicMappingId": "uuid",        // ❌ Wrong field name
  "inspectionMethod": "CALIPER",            // ❌ Wrong field name
  "sequence": 1,
  "specification": "25.4",
  "upperTolerance": 0.1,
  "lowerTolerance": 0.1,
  "unit": "mm",
  "sampleSize": 1,
  "acceptanceCriteria": "Within tolerance"
  // ❌ Missing required fields: characteristicName, measurementMethod, inspectionType
}
```

### Request Body - AFTER (Fixed)
```json
{
  "characteristicId": "uuid",                     // ✅ Optional link to characteristic
  "mappingId": "uuid",                            // ✅ Correct field name
  "characteristicNumber": "CH-001",               // ✅ Optional reference number
  "characteristicName": "Length",                 // ✅ REQUIRED - what is measured
  "drawingReference": "DWG-001",                  // ✅ Optional
  "nomenclatureReference": "NOM-001",             // ✅ Optional
  "lirReference": "LIR-001",                      // ✅ Optional
  "specification": "25.4",                        // ✅ Nominal value
  "upperTolerance": 0.1,                          // ✅ Plus tolerance
  "lowerTolerance": 0.1,                          // ✅ Minus tolerance
  "unit": "mm",                                   // ✅ Measurement unit
  "measurementMethod": "DIMENSIONAL",             // ✅ REQUIRED - correct field name
  "instrumentRequirement": "Caliper ±0.01mm",     // ✅ Optional
  "inspectionType": "FIRST_ARTICLE",              // ✅ REQUIRED
  "acceptanceCriteria": "Within tolerance",       // ✅ REQUIRED
  "sampleSize": 1,                                // ✅ Required (defaults to 1)
  "remarks": "Special handling required"          // ✅ Optional
}
```

### Response - SUCCESS
```json
{
  "item": {
    "id": "uuid",
    "planId": "uuid",
    "sequence": 1,
    "characteristicName": "Length",
    "measurementMethod": "DIMENSIONAL",
    "inspectionType": "FIRST_ARTICLE",
    "specification": "25.4",
    "upperTolerance": 0.1,
    "lowerTolerance": 0.1,
    "unit": "mm",
    "acceptanceCriteria": "Within tolerance",
    "sampleSize": 1,
    "createdAt": "2026-12-10T..."
  }
}
```

### Response - ERROR (New Enhanced)
```json
{
  "error": "Failed to add item",
  "details": "Invalid `prisma.inspectionPlanItem.create()` invocation: Missing required field: characteristicName",
  "code": "P2012"
}
```

### Field Validation Rules

| Field | Required | Type | Allowed Values | Default |
|-------|----------|------|----------------|---------|
| characteristicName | ✅ Yes | String | Any | - |
| measurementMethod | ✅ Yes | String | DIMENSIONAL, VISUAL, FUNCTIONAL, COORDINATE | - |
| inspectionType | ✅ Yes | String | FIRST_ARTICLE, PRODUCTION, FINAL | - |
| acceptanceCriteria | ✅ Yes | String | Any | "Within tolerance" |
| sampleSize | No | Integer | >= 1 | 1 |
| specification | No | String | Any | null |
| upperTolerance | No | Float | Any | null |
| lowerTolerance | No | Float | Any | null |
| unit | No | String | Any | null |
| instrumentRequirement | No | String | Any | null |
| remarks | No | String | Any | null |

---

## 2. List Inspection Plans (with Status Filter)

### Endpoint
```
GET /api/sks/workspaces/:workspaceId/inspection-plans
```

### Query Parameters - NEW
```
?status=APPROVED
```

### Request Examples

**Get all plans:**
```
GET /api/sks/workspaces/abc123/inspection-plans
```

**Get only approved plans (NEW):**
```
GET /api/sks/workspaces/abc123/inspection-plans?status=APPROVED
```

**Get only draft plans:**
```
GET /api/sks/workspaces/abc123/inspection-plans?status=DRAFT
```

### Response
```json
{
  "plans": [
    {
      "id": "uuid",
      "sksWorkspaceId": "uuid",
      "title": "First Article Inspection Plan",
      "planNumber": "IP-001",
      "revision": "A",
      "status": "APPROVED",
      "description": "...",
      "createdAt": "2026-12-10T...",
      "createdById": "uuid",
      "createdBy": {
        "id": "uuid",
        "name": "Engineer Name"
      },
      "_count": {
        "items": 5,
        "reviews": 1
      }
    }
  ]
}
```

---

## 3. List Inspection Execution Runs (with Status Filter)

### Endpoint
```
GET /api/sks/workspaces/:workspaceId/inspection-execution
```

### Query Parameters - NEW
```
?status=SUBMITTED
```

### Request Examples

**Get all runs:**
```
GET /api/sks/workspaces/abc123/inspection-execution
```

**Get only submitted runs (NEW):**
```
GET /api/sks/workspaces/abc123/inspection-execution?status=SUBMITTED
```

**Get only in-progress runs:**
```
GET /api/sks/workspaces/abc123/inspection-execution?status=IN_PROGRESS
```

### Response
```json
{
  "runs": [
    {
      "id": "uuid",
      "sksWorkspaceId": "uuid",
      "planId": "uuid",
      "plan": {
        "planNumber": "IP-001",
        "revision": "A",
        "title": "First Article Inspection Plan"
      },
      "runNumber": "RUN-001",
      "status": "SUBMITTED",
      "inspectorId": "uuid",
      "inspector": {
        "id": "uuid",
        "name": "Inspector Name"
      },
      "startedAt": "2026-12-10T...",
      "submittedAt": "2026-12-10T...",
      "remarks": "...",
      "_count": {
        "observations": 15
      }
    }
  ]
}
```

---

## 4. Frontend Component Changes

### InspectionPlanDialog.tsx

**Form Fields Added:**
```typescript
// New required fields in form
<input name="characteristicName" required />
<select name="measurementMethod" required>
  <option value="DIMENSIONAL">DIMENSIONAL</option>
  <option value="VISUAL">VISUAL</option>
  <option value="FUNCTIONAL">FUNCTIONAL</option>
  <option value="COORDINATE">COORDINATE</option>
</select>
<select name="inspectionType" required>
  <option value="FIRST_ARTICLE">FIRST_ARTICLE</option>
  <option value="PRODUCTION">PRODUCTION</option>
  <option value="FINAL">FINAL</option>
</select>
```

**API Call Change:**
```typescript
// BEFORE
await api.post(`/sks/workspaces/${workspaceId}/inspection-plans/${planId}/items`, {
  characteristicMappingId: item.characteristicMappingId,
  inspectionMethod: item.inspectionMethod,
  // ... incomplete payload
});

// AFTER
await api.post(`/sks/workspaces/${workspaceId}/inspection-plans/${planId}/items`, {
  mappingId: item.mappingId || undefined,
  characteristicName: item.characteristicName || 'Unnamed Characteristic',
  measurementMethod: item.measurementMethod || 'DIMENSIONAL',
  inspectionType: item.inspectionType || 'FIRST_ARTICLE',
  acceptanceCriteria: item.acceptanceCriteria || 'Within tolerance',
  // ... complete payload with defaults
});
```

### InspectionExecutionDialog.tsx

**API Call Change:**
```typescript
// BEFORE
const res = await api.get(`/sks/workspaces/${workspaceId}/inspection-plans`);
const approved = res.data.plans.filter(p => p.status === 'APPROVED');
setApprovedPlans(approved);

// AFTER
const res = await api.get(`/sks/workspaces/${workspaceId}/inspection-plans?status=APPROVED`);
setApprovedPlans(res.data.plans || []);
```

**Display Change:**
```typescript
// BEFORE
{item.inspectionMethod && (
  <div>Method: {item.inspectionMethod}</div>
)}

// AFTER
{item.measurementMethod && (
  <div>Method: {item.measurementMethod}</div>
)}
```

### SksLirReportDialog.tsx

**API Call Change:**
```typescript
// BEFORE
const [plansRes, runsRes] = await Promise.all([
  api.get(`/sks/workspaces/${workspaceId}/inspection-plans`),
  api.get(`/sks/workspaces/${workspaceId}/inspection-execution`)
]);
const approved = plansRes.data.plans.filter(p => p.status === 'APPROVED');
const submitted = runsRes.data.runs.filter(r => r.status === 'SUBMITTED');

// AFTER
const [plansRes, runsRes] = await Promise.all([
  api.get(`/sks/workspaces/${workspaceId}/inspection-plans?status=APPROVED`),
  api.get(`/sks/workspaces/${workspaceId}/inspection-execution?status=SUBMITTED`)
]);
setApprovedPlans(plansRes.data.plans || []);
setSubmittedRuns(runsRes.data.runs || []);
```

---

## 5. TypeScript Type Changes

### InspectionPlanItem Interface

```typescript
// BEFORE
export interface InspectionPlanItem {
  id: string;
  planId: string;
  sequence: number;
  characteristicId?: string;
  characteristicMappingId?: string;              // ❌ Wrong
  specification?: string;
  upperTolerance?: number | null;
  lowerTolerance?: number | null;
  unit?: string;
  inspectionMethod?: string;                     // ❌ Wrong
  sampleSize?: number;
  acceptanceCriteria?: string;
}

// AFTER
export interface InspectionPlanItem {
  id: string;
  planId: string;
  sequence: number;
  characteristicId?: string;
  mappingId?: string;                            // ✅ Correct
  characteristicNumber?: string;                 // ✅ Added
  characteristicName?: string;                   // ✅ Added
  drawingReference?: string;                     // ✅ Added
  nomenclatureReference?: string;                // ✅ Added
  lirReference?: string;                         // ✅ Added
  specification?: string;
  upperTolerance?: number | null;
  lowerTolerance?: number | null;
  unit?: string;
  measurementMethod?: string;                    // ✅ Correct
  instrumentRequirement?: string;                // ✅ Added
  inspectionType?: string;                       // ✅ Added
  acceptanceCriteria?: string;
  sampleSize?: number;
  remarks?: string;                              // ✅ Added
}
```

---

## Migration Guide

If you have existing inspection plan items in the database, they may need data migration:

### SQL Migration Script (if needed)

```sql
-- Check for items with missing required fields
SELECT id, planId, characteristicName, measurementMethod, inspectionType, acceptanceCriteria
FROM InspectionPlanItem
WHERE characteristicName IS NULL 
   OR measurementMethod IS NULL 
   OR inspectionType IS NULL 
   OR acceptanceCriteria IS NULL;

-- Set default values for existing items
UPDATE InspectionPlanItem
SET 
  characteristicName = COALESCE(characteristicName, 'Legacy Characteristic'),
  measurementMethod = COALESCE(measurementMethod, 'DIMENSIONAL'),
  inspectionType = COALESCE(inspectionType, 'FIRST_ARTICLE'),
  acceptanceCriteria = COALESCE(acceptanceCriteria, 'Within tolerance')
WHERE characteristicName IS NULL 
   OR measurementMethod IS NULL 
   OR inspectionType IS NULL 
   OR acceptanceCriteria IS NULL;
```

---

## Testing with cURL

### Create Inspection Plan Item
```bash
curl -X POST http://localhost:3000/api/sks/workspaces/WORKSPACE_ID/inspection-plans/PLAN_ID/items \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "characteristicName": "Length",
    "measurementMethod": "DIMENSIONAL",
    "inspectionType": "FIRST_ARTICLE",
    "specification": "25.4",
    "upperTolerance": 0.1,
    "lowerTolerance": 0.1,
    "unit": "mm",
    "acceptanceCriteria": "Within tolerance",
    "sampleSize": 1
  }'
```

### List Approved Plans
```bash
curl http://localhost:3000/api/sks/workspaces/WORKSPACE_ID/inspection-plans?status=APPROVED \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### List Submitted Runs
```bash
curl http://localhost:3000/api/sks/workspaces/WORKSPACE_ID/inspection-execution?status=SUBMITTED \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## Summary of Breaking Changes

| Component | Breaking Change | Migration Required |
|-----------|----------------|-------------------|
| InspectionPlanItem API | Field name changes (`characteristicMappingId` → `mappingId`, `inspectionMethod` → `measurementMethod`) | ✅ Yes - Update API calls |
| InspectionPlanItem API | New required fields (`characteristicName`, `measurementMethod`, `inspectionType`, `acceptanceCriteria`) | ✅ Yes - Provide defaults |
| TypeScript Types | Interface changes | ✅ Yes - Update imports |
| Frontend Components | Form field changes | ⚠️ Maybe - If using custom forms |
| Database | Schema compliance | ⚠️ Maybe - If existing data missing required fields |

---

## Rollback Plan

If issues occur after deployment:

1. **Revert Code Changes:**
   ```bash
   git revert <commit-hash>
   git push
   ```

2. **Restore Previous API Contract:**
   - Backend: Restore old field names as aliases
   - Frontend: Keep both old and new field names temporarily

3. **Data Cleanup:**
   - Run SQL to remove items created with new structure
   - Restore from backup if needed

---

## Support

For issues or questions:
- Check backend console logs for detailed error messages
- Check browser console for client-side errors
- Refer to `INSPECTION-FIXES-SUMMARY.md` for comprehensive fix details
- Review `SKS-INSPECTION-TESTING-GUIDE.md` for manual testing procedures
