# Where Engineering Analysis Results Are Saved

**Last Updated:** 2025-06-15

---

## Database Tables

The engineering analysis results are saved to **3 database tables**:

### 1. `EngineeringAnalysisRun`
**Stores:** Overall analysis run information

**Key Fields:**
- `id` - Unique run identifier
- `sksWorkspaceId` - Which workspace it belongs to
- `initiatedById` - User who started the analysis
- `pageNumber` - Which PDF page was analyzed
- `extractionMode` - Mode used ('auto', 'vector', 'ai', etc.)
- `extractionInput` - Raw dimensions extracted (JSON)
- `aiOutput` - Full Gemini API response (JSON)
- `createdAt` - Timestamp

**Location:**
```
Database: backend/prisma/dev-feature.db
Table: EngineeringAnalysisRun
```

### 2. `EngineeringAnalysisCandidate`
**Stores:** Individual dimension classifications

**Key Fields:**
- `id` - Unique candidate identifier
- `analysisRunId` - Links to parent run
- `candidateIndex` - Order (0, 1, 2, ...)
- `originalDimensionText` - e.g., "15.4 MIN"
- `normalizedParameterName` - e.g., "overall_length"
- `value` - Numeric value (15.4)
- `unit` - Unit (mm, in, deg)
- `confidence` - AI confidence (0.0 - 1.0)
- `explanation` - AI reasoning
- `location` - Position on page (JSON)

**Location:**
```
Database: backend/prisma/dev-feature.db
Table: EngineeringAnalysisCandidate
```

### 3. `EngineeringAnalysisReview`
**Stores:** Engineer review/approval of candidates

**Key Fields:**
- `id` - Unique review identifier
- `candidateId` - Which candidate was reviewed
- `reviewerId` - User who reviewed
- `decision` - 'APPROVE', 'REJECT', 'MODIFY'
- `correction` - Modified value if needed (JSON)
- `comment` - Review notes

**Location:**
```
Database: backend/prisma/dev-feature.db
Table: EngineeringAnalysisReview
```

---

## How Results Are Saved

### Backend Code Flow

**File:** `backend/src/controllers/sksEngineeringAnalysisController.ts`

**Lines 240-275:** When analysis completes:

```typescript
// 1. Create the run record
const run = await prisma.engineeringAnalysisRun.create({
  data: {
    sksWorkspaceId: currentWorkspace.id,
    initiatedById: currentActor.id,
    pageNumber,
    extractionMode,
    extractionInput: serializeJson(result.extractionInput),  // All 23 extracted dimensions
    aiOutput: serializeJson(result.analysis),                 // Full Gemini response
    
    // 2. Create all candidate records (one per dimension)
    candidates: {
      create: analysis.items.map((item, candidateIndex) => ({
        candidateIndex,
        originalDimensionText: item.originalDimensionText,   // "15.4 MIN"
        normalizedParameterName: item.normalizedParameterName, // "overall_length"
        value: item.value,                                    // 15.4
        unit: item.unit,                                      // "mm"
        confidence: item.confidence,                          // 0.95
        explanation: item.explanation,                        // AI reasoning
        location: serializeJson(item.location),               // Position on page
        // ... more fields
      }))
    }
  }
});
```

---

## How to View Results

### Option 1: Frontend (Recommended)

**URL:** `http://localhost:3001/sks-workspace`

**Steps:**
1. Navigate to SKS Workspace
2. Select your inspection session
3. Click "Engineering Analysis" tab
4. You'll see:
   - List of all analysis runs
   - Click a run to see all candidates
   - Each candidate shows:
     - Original text
     - Classified parameter
     - Confidence score
     - AI explanation

### Option 2: API Endpoints

**Get All Runs for a Session:**
```http
GET /api/sks/workspaces/session/{sessionId}/analysis-runs
Authorization: Bearer {your-token}
```

**Get Specific Run Details:**
```http
GET /api/sks/workspaces/analysis-run/{runId}
Authorization: Bearer {your-token}
```

**Response Example:**
```json
{
  "run": {
    "id": "abc123",
    "pageNumber": 1,
    "extractionMode": "ai",
    "createdAt": "2025-06-15T10:30:00Z",
    "initiatedBy": {
      "id": "user1",
      "name": "John Doe"
    },
    "candidates": [
      {
        "candidateIndex": 0,
        "originalDimensionText": "15.4 MIN",
        "normalizedParameterName": "overall_length",
        "value": 15.4,
        "unit": "mm",
        "confidence": 0.95,
        "explanation": "This is the minimum overall length specification"
      },
      {
        "candidateIndex": 1,
        "originalDimensionText": "14.00 13.73",
        "normalizedParameterName": "diameter",
        "value": 14.0,
        "unit": "mm",
        "confidence": 0.88,
        "explanation": "Diameter with tolerance range"
      }
      // ... 21 more candidates
    ]
  }
}
```

### Option 3: Database Direct Access

**Using SQLite CLI:**
```bash
cd d:\Dim-SKS\backend\prisma
sqlite3 dev-feature.db

# View all runs
SELECT id, pageNumber, extractionMode, createdAt 
FROM EngineeringAnalysisRun 
ORDER BY createdAt DESC;

# View candidates for a specific run
SELECT candidateIndex, originalDimensionText, normalizedParameterName, 
       value, unit, confidence 
FROM EngineeringAnalysisCandidate 
WHERE analysisRunId = 'abc123' 
ORDER BY candidateIndex;

# Count total runs
SELECT COUNT(*) FROM EngineeringAnalysisRun;

# Count total candidates
SELECT COUNT(*) FROM EngineeringAnalysisCandidate;
```

**Using Prisma Studio:**
```bash
cd d:\Dim-SKS\backend
npx prisma studio
```

Then open: `http://localhost:5555`

Browse:
- `EngineeringAnalysisRun` table
- `EngineeringAnalysisCandidate` table
- `EngineeringAnalysisReview` table

---

## Data Format

### Stored JSON Fields

#### `extractionInput` (in EngineeringAnalysisRun)
Full extraction context:
```json
{
  "inspectionSessionId": "sess123",
  "drawingId": "draw456",
  "pageNumber": 1,
  "extractionMode": "ai",
  "vectorResults": [],
  "ocrResults": [],
  "fusedResults": [...],  // 23 extracted dimensions
  "drawingMetadata": {
    "drawingName": "Part-XYZ",
    "drawingRevision": "Rev A",
    "partNumber": "ABC-123",
    "partName": "Bolt"
  }
}
```

#### `aiOutput` (in EngineeringAnalysisRun)
Full Gemini classification response:
```json
{
  "drawingMetadata": {...},
  "pageNumber": 1,
  "model": "gemini-3.5-flash-lite",
  "reviewStatus": "UNVERIFIED",
  "items": [
    {
      "candidateId": "dim-0",
      "parameterName": "overall_length",
      "confidence": 0.95,
      "viewReference": "FRONT",
      "explanation": "..."
    }
    // ... 22 more items
  ],
  "warnings": []
}
```

#### `location` (in EngineeringAnalysisCandidate)
Position on PDF page:
```json
{
  "bbox": {
    "x0": 0.054,
    "y0": 0.421,
    "x1": 0.15,
    "y1": 0.45
  }
}
```

---

## File System (Not Saved)

**Note:** Results are **NOT** saved as files. Everything is in the database.

The original PDF drawings are saved as files:
```
backend/uploads/{filename}.pdf
```

But engineering analysis results are **only in database** for:
- Faster querying
- Better relationships (linking runs to sessions to drawings)
- Review workflow support
- Easier API access

---

## Summary

| What | Where | How to Access |
|------|-------|---------------|
| **Analysis Runs** | `EngineeringAnalysisRun` table | Frontend UI, API, or Prisma Studio |
| **Classified Dimensions** | `EngineeringAnalysisCandidate` table | Frontend UI, API, or Prisma Studio |
| **Engineer Reviews** | `EngineeringAnalysisReview` table | Frontend UI (after review feature is used) |
| **Full JSON Data** | `extractionInput` and `aiOutput` fields | API or database query |

**Primary Access Method:** Frontend at `http://localhost:3001/sks-workspace`

**Database Location:** `backend/prisma/dev-feature.db`

**API Endpoints:**
- `GET /api/sks/workspaces/session/{sessionId}/analysis-runs`
- `GET /api/sks/workspaces/analysis-run/{runId}`

---

## Quick Check

To verify results are being saved:

```bash
cd d:\Dim-SKS\backend\prisma
sqlite3 dev-feature.db "SELECT COUNT(*) FROM EngineeringAnalysisRun;"
sqlite3 dev-feature.db "SELECT COUNT(*) FROM EngineeringAnalysisCandidate;"
```

If you see counts > 0, results are being saved successfully!

---
