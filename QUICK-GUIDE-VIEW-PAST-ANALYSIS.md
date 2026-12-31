# Quick Guide: How to View Past Engineering Analysis

## 🎯 Goal
View engineering analysis you ran previously, including all detected dimensions, corrections, and reviews.

---

## ⚡ Quick Answer

**The history feature already exists!**

Navigate to: **SKS Workspace → History Tab**

---

## 📍 Step-by-Step Instructions

### Method 1: History Tab (Timeline View)

```
1. Click "SKS Workspace" in main menu
   ↓
2. Select your inspection session (e.g., "PART-001 - Batch 123")
   ↓
3. Click "History" tab at the top
   ↓
4. Filter by "Engineering Analysis" phase
   ↓
5. See complete timeline:
   - When analysis was run
   - Who ran it
   - How many dimensions detected
   - All reviews (Accept/Correct/Reject)
   - All corrections made
```

### Method 2: Engineering Analysis Panel (Direct Access)

```
1. Click "SKS Workspace" in main menu
   ↓
2. Select your inspection session
   ↓
3. Click "Engineering Analysis" tab
   ↓
4. Scroll to "Past Analysis Runs" section
   ↓
5. Click "View Details" or "View on Drawing" on any past run
   ↓
6. See interactive drawing with all annotations and corrections
```

---

## 📊 What You Can See

### In History Tab
- ✅ Complete activity timeline
- ✅ Who did what, and when
- ✅ Engineering analysis runs
- ✅ Candidates generated
- ✅ Reviews submitted
- ✅ Corrections made (before/after values)
- ✅ Manual annotations added
- ✅ Reports generated

### In Engineering Analysis Tab
- ✅ List of all past analysis runs
- ✅ Run timestamp
- ✅ Page number analyzed
- ✅ Candidates detected count
- ✅ Interactive drawing view
- ✅ All dimension details
- ✅ Corrected values displayed

---

## 🔍 Example: Finding Your Past Analysis

**Question:** "I ran analysis on PART-001 last week. Where is it?"

**Answer:**

```
Step 1: Navigate to SKS Workspace
   └─ Click "SKS Workspace" in menu

Step 2: Select Session
   └─ Find and click "PART-001 - Batch 123"

Step 3: Choose Your View

   Option A - Timeline View (History Tab)
   ├─ Click "History" tab
   ├─ Filter: "Engineering Analysis"
   └─ See all analysis events chronologically

   Option B - Direct Access (Engineering Analysis Tab)
   ├─ Click "Engineering Analysis" tab
   ├─ See "Past Analysis Runs (3)"
   ├─ Find your run: "Jan 15, 2024 10:30 AM"
   └─ Click "View on Drawing" → Opens interactive view
```

---

## 🎨 Visual Navigation

```
┌─────────────────────────────────────────────┐
│ Main Navigation Bar                         │
│  Home | Inspections | SKS Workspace | ...   │ ← Click here
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│ SKS Workspace                               │
├─────────────────────────────────────────────┤
│ Session: [PART-001 - Batch 123 ▼]          │ ← Select session
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│ Tabs:                                       │
│ [Inspection] [Engineering Analysis]         │
│ [Mapping] [Plans] [Execution] [History]    │ ← Click History
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│ History Timeline                            │
├─────────────────────────────────────────────┤
│ Filter: [Engineering Analysis ▼]            │ ← Filter here
│                                             │
│ ⚫ Jan 15, 10:30 AM - Analysis Run          │
│    By: John Engineer | Page 1              │
│    26 candidates detected                   │
│                                             │
│ ⚫ Jan 15, 10:35 AM - Review: CORRECT       │
│    diameter: 12.80 → 12.00 mm              │
│    Comment: "Drawing shows 12.00"          │
│                                             │
│ ⚫ Jan 15, 10:36 AM - Review: ACCEPT        │
│    thread_pitch: M10×1.5 accepted          │
│    ...                                      │
└─────────────────────────────────────────────┘
```

---

## 🗂️ What Data is Stored?

**Everything!** Including:

| Data Type | Stored? | Viewable? |
|-----------|---------|-----------|
| Analysis run timestamp | ✅ Yes | ✅ Yes |
| Who initiated analysis | ✅ Yes | ✅ Yes |
| Page analyzed | ✅ Yes | ✅ Yes |
| Extraction mode (AI model) | ✅ Yes | ✅ Yes |
| All detected dimensions | ✅ Yes | ✅ Yes |
| AI confidence scores | ✅ Yes | ✅ Yes |
| Original AI values | ✅ Yes | ✅ Yes (preserved) |
| Corrected values | ✅ Yes | ✅ Yes |
| Accept/Correct/Reject decisions | ✅ Yes | ✅ Yes |
| Review comments | ✅ Yes | ✅ Yes |
| Manual annotations | ✅ Yes | ✅ Yes (marked as MANUAL) |
| Deleted candidates | ✅ Yes (soft delete) | ⚠️ Hidden (admin can restore) |
| Annotation positions | ✅ Yes | ✅ Yes |

**Nothing is lost!** All data is permanently stored in the database.

---

## 🔧 Backend API (For Developers)

```javascript
// Get session history
GET /api/sks/history/session/:sessionId

// Get all analysis runs for a session
GET /api/sks/workspaces/session/:sessionId/analysis-runs

// Get specific run details
GET /api/sks/workspaces/analysis-runs/:runId

// Response includes:
{
  "run": {
    "id": "uuid",
    "createdAt": "2024-01-15T10:30:00Z",
    "pageNumber": 1,
    "extractionMode": "GEMINI_VISION_PRO",
    "initiatedBy": { "name": "John", "role": "ENGINEER" },
    "candidates": [
      {
        "id": "uuid",
        "originalDimensionText": "Ø12.80 MAX.",
        "normalizedParameterName": "diameter",
        "value": 12.8,
        "unit": "mm",
        "confidence": 0.98,
        "reviews": [
          {
            "decision": "CORRECT",
            "correction": {
              "value": 12.0,
              "unit": "mm",
              "normalizedParameterName": "diameter"
            },
            "reviewer": { "name": "John" },
            "createdAt": "2024-01-15T10:35:00Z"
          }
        ]
      }
      // ... 25 more candidates
    ]
  }
}
```

---

## ❓ Common Questions

### Q: Where is my analysis from last week?
**A:** SKS Workspace → Select session → History tab → Filter "Engineering Analysis"

### Q: Can I see what values I corrected?
**A:** Yes! History shows both original AI values and corrected values side-by-side.

### Q: Can I view the drawing with past annotations?
**A:** Yes! Engineering Analysis tab → Past Runs → Click "View on Drawing"

### Q: Are deleted candidates saved?
**A:** Yes! They're soft-deleted (marked as deleted but not removed from database).

### Q: Can I see who made corrections?
**A:** Yes! History shows actor (user) for every event.

### Q: How far back does history go?
**A:** Forever! All data is permanently stored unless you manually delete the inspection session.

---

## 🚀 Summary

**You already have full history tracking!**

✅ **No new code needed**  
✅ **All past analysis stored**  
✅ **Easy to access via UI**  
✅ **Complete audit trail**  

**Just navigate to: SKS Workspace → History Tab**

That's it! 🎉

