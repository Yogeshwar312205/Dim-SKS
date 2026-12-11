# Inspection Plan Review/Submit Fix

**Date:** December 10, 2026  
**Issue:** "Failed to submit plan" when clicking Submit/Approve button  
**Status:** ✅ FIXED

---

## Problem Description

When trying to submit or approve an inspection plan, users encountered an error:
- Clicking "Submit for Review" button → Failed
- Clicking "Approve" button → Failed
- Error message: "Failed to submit plan" or "Invalid action"

---

## Root Cause

**Mismatch between frontend and backend action values:**

### Frontend (Before Fix)
```typescript
// InspectionPlans.tsx
const handleReview = async (action: 'submit' | 'approve' | 'reject') => {
  await api.post(`/sks/workspaces/${workspaceId}/inspection-plans/${planId}/review`, {
    action,  // Sending: 'submit', 'approve', 'reject' (lowercase)
    comment
  });
}

// Button clicks
onClick={() => handleReview('submit')}     // ❌ Not valid
onClick={() => handleReview('approve')}    // ❌ Not valid
onClick={() => handleReview('reject')}     // ❌ Not valid
```

### Backend Validation
```typescript
// inspectionPlanController.ts
if (!['APPROVE', 'REJECT', 'REQUEST_CHANGES'].includes(action)) {
  return res.status(400).json({ error: 'Invalid action' });
}
// Expected: 'APPROVE', 'REJECT', 'REQUEST_CHANGES' (UPPERCASE)
```

**Result:** Backend rejected all requests with "Invalid action" error

---

## Additional Issues Found

1. **Wrong API Endpoint:** Frontend was calling `/review` but route is `/reviews` (plural)
2. **Workflow Mismatch:** Frontend showed IN_REVIEW workflow but backend implements direct DRAFT → APPROVED workflow
3. **Missing Actions:** Frontend didn't expose REQUEST_CHANGES action

---

## Solution Implemented

### 1. Fixed Action Values

**Updated Frontend to match backend expectations:**

```typescript
// AFTER FIX
const handleReview = async (action: 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES') => {
  await api.post(`/sks/workspaces/${workspaceId}/inspection-plans/${planId}/reviews`, {
    action,  // Now sending: 'APPROVE', 'REJECT', 'REQUEST_CHANGES'
    comment
  });
}
```

### 2. Fixed API Endpoint

```typescript
// BEFORE
await api.post(`.../${planId}/review`, { ... });   // ❌ Wrong

// AFTER
await api.post(`.../${planId}/reviews`, { ... });  // ✅ Correct (plural)
```

### 3. Updated UI Workflow

**Removed the two-step workflow and implemented direct approval:**

**BEFORE (Broken):**
```
DRAFT Plan
  ↓ Click "Submit for Review" → ❌ Failed (action: 'submit' not valid)
IN_REVIEW Plan
  ↓ Click "Approve" → ❌ Failed (action: 'approve' not valid)
APPROVED Plan
```

**AFTER (Fixed):**
```
DRAFT Plan
  ↓ Click "Approve Plan" → ✅ Works (action: 'APPROVE')
  ↓ Click "Reject Plan" → ✅ Works (action: 'REJECT')
  ↓ Click "Request Changes" → ✅ Works (action: 'REQUEST_CHANGES')
APPROVED / REJECTED / DRAFT Plan
```

### 4. Updated Button UI

**New buttons for DRAFT plans (all visible for ADMIN/ENGINEER):**

```typescript
{selectedPlan.status === 'DRAFT' && canApprovePlans && (
  <>
    <button onClick={() => handleReview('APPROVE')}>
      ✅ Approve Plan
    </button>
    <button onClick={() => handleReview('REJECT')}>
      ❌ Reject Plan
    </button>
    <button onClick={() => handleReview('REQUEST_CHANGES')}>
      🔄 Request Changes
    </button>
  </>
)}
```

---

## Workflow Explanation

### Backend Status Transitions

| Current Status | Action | New Status | Description |
|----------------|--------|------------|-------------|
| DRAFT | APPROVE | APPROVED | Plan is approved and ready for use |
| DRAFT | REJECT | REJECTED | Plan is rejected and cannot be used |
| DRAFT | REQUEST_CHANGES | DRAFT | Plan stays in draft, reviewer requests changes |
| APPROVED | (locked) | APPROVED | Cannot modify approved plans |
| REJECTED | (locked) | REJECTED | Cannot modify rejected plans |

### Database Schema (InspectionPlan.status)

Possible values: `DRAFT | IN_REVIEW | APPROVED | REJECTED | SUPERSEDED`

**Note:** The current implementation doesn't use IN_REVIEW status. Plans go directly from DRAFT to APPROVED/REJECTED.

---

## Files Modified

### Frontend
**File:** `frontend/src/pages/InspectionPlans.tsx`

**Changes:**
1. ✅ Fixed `handleReview` function signature: `'submit' | 'approve' | 'reject'` → `'APPROVE' | 'REJECT' | 'REQUEST_CHANGES'`
2. ✅ Fixed API endpoint: `/review` → `/reviews`
3. ✅ Updated button click handlers to use uppercase actions
4. ✅ Removed IN_REVIEW workflow logic
5. ✅ Added REQUEST_CHANGES button
6. ✅ Changed button labels for clarity:
   - "Submit for Review" → "Approve Plan"
   - Added "Reject Plan"
   - Added "Request Changes"

---

## Testing Instructions

### Test 1: Approve Plan
1. Navigate to Inspection Plans
2. Create a new plan (or select existing DRAFT plan)
3. Add at least one item to the plan
4. Click on the plan to view details
5. Scroll to Review Actions section
6. *(Optional)* Add a review comment
7. Click **"Approve Plan"** button
8. ✅ **Expected:** Plan status changes to "APPROVED" (green badge)
9. ✅ **Expected:** Plan appears in Inspection Execution dropdowns

### Test 2: Reject Plan
1. Create a new DRAFT plan
2. Add items
3. View plan details
4. Add comment: "Design needs revision"
5. Click **"Reject Plan"** button
6. ✅ **Expected:** Plan status changes to "REJECTED" (red badge)
7. ✅ **Expected:** Plan does NOT appear in execution dropdowns

### Test 3: Request Changes
1. Create a new DRAFT plan
2. Add items
3. View plan details
4. Add comment: "Please add more tolerance details"
5. Click **"Request Changes"** button
6. ✅ **Expected:** Plan remains in "DRAFT" status (gray badge)
7. ✅ **Expected:** Review comment is recorded in plan history

### Test 4: Review History
1. Approve a plan
2. View plan details
3. Check "Review History" section
4. ✅ **Expected:** Shows review record with:
   - Reviewer name
   - Action taken (APPROVE/REJECT/REQUEST_CHANGES)
   - Comment (if provided)
   - Timestamp

---

## API Reference

### POST /api/sks/workspaces/:workspaceId/inspection-plans/:id/reviews

**Request Body:**
```json
{
  "action": "APPROVE",        // Required: "APPROVE" | "REJECT" | "REQUEST_CHANGES"
  "comment": "Looks good!"    // Optional: Review comment
}
```

**Response (Success):**
```json
{
  "plan": {
    "id": "uuid",
    "status": "APPROVED",
    "reviews": [
      {
        "id": "uuid",
        "reviewerId": "uuid",
        "reviewer": {
          "id": "uuid",
          "name": "Engineer Name"
        },
        "action": "APPROVE",
        "comment": "Looks good!",
        "previousStatus": "DRAFT",
        "newStatus": "APPROVED",
        "createdAt": "2026-12-10T..."
      }
    ]
  }
}
```

**Response (Error - Invalid Action):**
```json
{
  "error": "Invalid action"
}
```

**Response (Error - Permission Denied):**
```json
{
  "error": "Only ENGINEER/ADMIN can review"
}
```

---

## Permissions

| Role | Can Create Plan | Can Approve Plan | Can View DRAFT Plans | Can View APPROVED Plans |
|------|----------------|------------------|---------------------|------------------------|
| ADMIN | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes |
| ENGINEER | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes |
| INSPECTOR | ❌ No | ❌ No | ❌ No | ✅ Yes (read-only) |
| VIEWER | ❌ No | ❌ No | ❌ No | ✅ Yes (read-only) |

---

## Common Errors

### "Invalid action"
**Cause:** Frontend sending wrong action value  
**Solution:** Ensure using uppercase: `'APPROVE'`, `'REJECT'`, `'REQUEST_CHANGES'`

### "Only ENGINEER/ADMIN can review"
**Cause:** User role doesn't have permission  
**Solution:** Ensure user is logged in with ENGINEER or ADMIN role

### "Plan not found"
**Cause:** Invalid plan ID or workspace ID  
**Solution:** Verify plan exists and workspace ID is correct

### "Failed to approve plan"
**Cause:** Backend error or database issue  
**Solution:** Check backend console logs for detailed error

---

## Build Status

✅ **Frontend Build:** Success - 13,680 modules, Exit Code 0  
✅ **Backend Build:** No changes required

---

## Migration Notes

**No database migration required** - this is a frontend-only fix.

Existing InspectionPlanReview records in the database already store uppercase action values (`APPROVE`, `REJECT`, `REQUEST_CHANGES`) since that's what the backend expects.

---

## Related Files

- Frontend: `frontend/src/pages/InspectionPlans.tsx`
- Backend: `backend/src/controllers/inspectionPlanController.ts`
- Backend: `backend/src/routes/inspectionPlanRoutes.ts`
- Schema: `backend/prisma/schema.prisma` (InspectionPlan, InspectionPlanReview models)

---

## Summary

| Component | Before | After | Status |
|-----------|--------|-------|--------|
| Action values | 'submit', 'approve', 'reject' | 'APPROVE', 'REJECT', 'REQUEST_CHANGES' | ✅ Fixed |
| API endpoint | `/review` | `/reviews` | ✅ Fixed |
| Workflow | Two-step (Draft → IN_REVIEW → Approved) | Direct (Draft → Approved) | ✅ Simplified |
| UI buttons | 1 button (Submit for Review) | 3 buttons (Approve/Reject/Request Changes) | ✅ Enhanced |

**Result:** Inspection plan review/approval now works correctly! 🎉
