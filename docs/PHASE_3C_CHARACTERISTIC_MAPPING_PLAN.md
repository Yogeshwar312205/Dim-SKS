# Phase 3C: Characteristic Mapping - Implementation Plan

## 1. Project Audit Summary

### Existing Architecture

**Database Schema (Prisma):**
- ✅ `SksWorkspace` - 1:1 with InspectionSession
- ✅ `EngineeringAnalysisRun` - Stores AI analysis execution
- ✅ `EngineeringAnalysisCandidate` - Drawing characteristics from AI
- ✅ `EngineeringAnalysisReview` - Human review of candidates
- ✅ User roles: ADMIN, ENGINEER, INSPECTOR, VIEWER
- ✅ Authentication and authorization via JWT

**Backend Services:**
- ✅ `sksWorkspaceController.ts` - Workspace management
- ✅ `sksEngineeringAnalysisController.ts` - Analysis runs and reviews
- ✅ `sksHistoryController.ts` - Activity history
- ✅ `sksWorkspaceAccess.ts` - Access control utilities
- ✅ `sksEngineeringAnalysisPolicy.ts` - Role-based permissions

**Frontend Components:**
- ✅ `SksWorkspace.tsx` - Main workspace container
- ✅ `SksEngineeringAnalysisPanel.tsx` - Engineering analysis UI
- ✅ `SksWorkflowPanel.tsx` - Placeholder for other phases
- ✅ `SksWorkspaceNavigation.tsx` - Tab navigation
- ✅ 'characteristic-mapping' tab already exists (placeholder)

**Authorization Patterns:**
- ✅ ADMIN: Full access
- ✅ ENGINEER: Can review and approve
- ✅ INSPECTOR: Can initiate analysis, cannot approve
- ✅ VIEWER: Read-only

### Gaps Identified

**Missing Data Sources:**
- ❌ No part nomenclature characteristics table
- ❌ No LIR inspection characteristics table
- ❌ No reference document storage/extraction
- ❌ No mapping relationship table

**Key Finding:** 
The requirement mentions "19 part nomenclature characteristics" and "29 LIR inspection characteristics" but **no source documents or data files are present in the project**.

**Decision:** Implement the mapping infrastructure with **manual characteristic entry** as the initial data source, with extensibility for future document extraction.

---

## 2. Database Schema Design

### New Tables

#### A. `CharacteristicSource` (Reference Documents)
Stores metadata about source documents (nomenclature, LIR, etc.)

```prisma
model CharacteristicSource {
  id               String   @id @default(uuid())
  sksWorkspaceId   String
  workspace        SksWorkspace @relation(fields: [sksWorkspaceId], references: [id], onDelete: Cascade)
  sourceType       String   // "NOMENCLATURE", "LIR", "DRAWING", "MANUAL"
  documentName     String
  documentPath     String?
  revision         String?
  uploadedById     String?
  uploadedBy       User?    @relation(fields: [uploadedById], references: [id], onDelete: SetNull)
  createdAt        DateTime @default(now())
  
  characteristics  Characteristic[]
  
  @@index([sksWorkspaceId, sourceType])
}
```

#### B. `Characteristic` (Unified Characteristics)
Stores all characteristics from all sources (drawing, nomenclature, LIR)

```prisma
model Characteristic {
  id                    String   @id @default(uuid())
  sourceId              String
  source                CharacteristicSource @relation(fields: [sourceId], references: [id], onDelete: Cascade)
  sourceType            String   // "NOMENCLATURE", "LIR", "DRAWING"
  characteristicNumber  String?  // e.g., "1", "2a", "3.1" (from nomenclature/LIR)
  description           String
  specification         String?  // Nominal value, tolerance, etc.
  unit                  String?
  pageReference         Int?
  locationReference     String?  // View reference, section, detail
  drawingCandidateId    String?  @unique  // Link to EngineeringAnalysisCandidate if from drawing
  drawingCandidate      EngineeringAnalysisCandidate? @relation(fields: [drawingCandidateId], references: [id], onDelete: SetNull)
  metadata              String   // JSON: tolerances, ranges, source-specific data
  createdById           String
  createdBy             User     @relation(fields: [createdById], references: [id], onDelete: Restrict)
  createdAt             DateTime @default(now())
  
  mappingsFrom          CharacteristicMapping[] @relation("FromCharacteristic")
  mappingsTo            CharacteristicMapping[] @relation("ToCharacteristic")
  
  @@index([sourceId, sourceType])
  @@index([drawingCandidateId])
}
```

#### C. `CharacteristicMapping` (Relationships)
Stores many-to-many mapping relationships

```prisma
model CharacteristicMapping {
  id                  String   @id @default(uuid())
  sksWorkspaceId      String
  workspace           SksWorkspace @relation(fields: [sksWorkspaceId], references: [id], onDelete: Cascade)
  fromCharacteristicId String
  fromCharacteristic  Characteristic @relation("FromCharacteristic", fields: [fromCharacteristicId], references: [id], onDelete: Cascade)
  toCharacteristicId  String
  toCharacteristic    Characteristic @relation("ToCharacteristic", fields: [toCharacteristicId], references: [id], onDelete: Cascade)
  mappingType         String   // "DRAWING_TO_NOMENCLATURE", "NOMENCLATURE_TO_LIR", "DRAWING_TO_LIR"
  status              String   // "UNMAPPED", "SUGGESTED", "UNCONFIRMED", "CONFIRMED", "REJECTED"
  explanation         String?  // Why this mapping was suggested/created
  createdById         String
  createdBy           User     @relation(fields: [createdById], references: [id], onDelete: Restrict)
  createdAt           DateTime @default(now())
  
  reviews             CharacteristicMappingReview[]
  
  @@unique([fromCharacteristicId, toCharacteristicId])
  @@index([sksWorkspaceId, status])
  @@index([mappingType, status])
}
```

#### D. `CharacteristicMappingReview` (Approval History)
Tracks review and approval history

```prisma
model CharacteristicMappingReview {
  id          String   @id @default(uuid())
  mappingId   String
  mapping     CharacteristicMapping @relation(fields: [mappingId], references: [id], onDelete: Cascade)
  reviewerId  String
  reviewer    User     @relation(fields: [reviewerId], references: [id], onDelete: Restrict)
  sequence    Int      // Sequential review number
  decision    String   // "CONFIRM", "REJECT", "REQUEST_CLARIFICATION"
  comment     String?
  createdAt   DateTime @default(now())
  
  @@unique([mappingId, sequence])
  @@index([reviewerId, createdAt])
}
```

### Schema Additions to Existing Models

```prisma
model User {
  // ... existing fields ...
  characteristicsCreated          Characteristic[]
  characteristicMappingsCreated   CharacteristicMapping[]
  characteristicMappingReviews    CharacteristicMappingReview[]
  characteristicSourcesUploaded   CharacteristicSource[]
}

model SksWorkspace {
  // ... existing fields ...
  characteristicSources           CharacteristicSource[]
  characteristicMappings          CharacteristicMapping[]
}

model EngineeringAnalysisCandidate {
  // ... existing fields ...
  characteristic                  Characteristic?
}
```

---

## 3. Data Flow Architecture

### Characteristic Import Flow

```
1. DRAWING CHARACTERISTICS (Automatic)
   EngineeringAnalysisCandidate (reviewed) 
   → Characteristic (sourceType: DRAWING)
   
2. NOMENCLATURE CHARACTERISTICS (Manual Entry)
   User enters via UI
   → CharacteristicSource (sourceType: NOMENCLATURE)
   → Characteristic (sourceType: NOMENCLATURE)
   
3. LIR CHARACTERISTICS (Manual Entry)
   User enters via UI
   → CharacteristicSource (sourceType: LIR)
   → Characteristic (sourceType: LIR)
```

### Mapping Creation Flow

```
User selects characteristics from different sources
   ↓
System creates CharacteristicMapping (status: UNCONFIRMED)
   ↓
ENGINEER reviews mapping
   ↓
CharacteristicMappingReview created (decision: CONFIRM/REJECT)
   ↓
Mapping status updated to CONFIRMED or REJECTED
```

---

## 4. API Endpoints

### Characteristic Sources

```
GET    /api/sks/workspaces/:workspaceId/sources
POST   /api/sks/workspaces/:workspaceId/sources
GET    /api/sks/workspaces/:workspaceId/sources/:sourceId
DELETE /api/sks/workspaces/:workspaceId/sources/:sourceId
```

### Characteristics

```
GET    /api/sks/workspaces/:workspaceId/characteristics
POST   /api/sks/workspaces/:workspaceId/characteristics
GET    /api/sks/workspaces/:workspaceId/characteristics/:id
PUT    /api/sks/workspaces/:workspaceId/characteristics/:id
DELETE /api/sks/workspaces/:workspaceId/characteristics/:id

GET    /api/sks/workspaces/:workspaceId/characteristics?sourceType=NOMENCLATURE
GET    /api/sks/workspaces/:workspaceId/characteristics?sourceType=LIR
GET    /api/sks/workspaces/:workspaceId/characteristics?sourceType=DRAWING
```

### Characteristic Mappings

```
GET    /api/sks/workspaces/:workspaceId/mappings
POST   /api/sks/workspaces/:workspaceId/mappings
GET    /api/sks/workspaces/:workspaceId/mappings/:id
PUT    /api/sks/workspaces/:workspaceId/mappings/:id
DELETE /api/sks/workspaces/:workspaceId/mappings/:id

GET    /api/sks/workspaces/:workspaceId/mappings?status=CONFIRMED
GET    /api/sks/workspaces/:workspaceId/mappings?status=UNCONFIRMED
GET    /api/sks/workspaces/:workspaceId/mappings?mappingType=DRAWING_TO_NOMENCLATURE

POST   /api/sks/workspaces/:workspaceId/mappings/:id/reviews
GET    /api/sks/workspaces/:workspaceId/mappings/:id/reviews
```

---

## 5. Authorization Rules

### Characteristic Management
- **CREATE:** INSPECTOR, ENGINEER, ADMIN (workspace access required)
- **READ:** Any workspace collaborator
- **UPDATE:** Creator or ENGINEER/ADMIN
- **DELETE:** Creator or ADMIN only

### Mapping Management
- **CREATE:** INSPECTOR, ENGINEER, ADMIN
- **READ:** Any workspace collaborator
- **UPDATE:** ENGINEER, ADMIN only
- **DELETE:** ADMIN only

### Mapping Reviews
- **CREATE (Approve/Reject):** ENGINEER, ADMIN only
- **READ:** Any workspace collaborator

---

## 6. Frontend UI Design

### Layout Structure

```
┌─────────────────────────────────────────────────────────────┐
│ SKS Workspace > Characteristic Mapping                      │
├─────────────────────────────────────────────────────────────┤
│ [Add Nomenclature] [Add LIR] [Import Drawing Candidates]   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│ ┌─────────────┬────────────────┬──────────────┐           │
│ │  DRAWING    │  NOMENCLATURE  │     LIR      │           │
│ │ 15 chars    │   19 chars     │  29 chars    │           │
│ │             │                │              │           │
│ │ [Filter▼]   │  [Filter▼]     │  [Filter▼]   │           │
│ │ ☐ Mapped    │  ☐ Mapped      │  ☐ Mapped    │           │
│ │ ☐ Unmapped  │  ☐ Unmapped    │  ☐ Unmapped  │           │
│ │             │                │              │           │
│ │ ◉ 1. 70±0.6 │  ☐ 1. Overall  │  ☐ 1. Total  │           │
│ │   Overall   │     Length     │     Length   │           │
│ │   Length    │     Nominal:   │     Spec:    │           │
│ │   Page 1    │     70.0mm     │     70±0.6   │           │
│ │   SECTION A │     Tol: ±0.6  │     Method:  │           │
│ │   ✓ Reviewed│                │     Caliper  │           │
│ │             │                │              │           │
│ │ ☐ 2. Ø40+3  │  ☐ 2. Bearing  │  ☐ 2. Shaft  │           │
│ │   Diameter  │     Diameter   │     Dia      │           │
│ │   ...       │     ...        │     ...      │           │
│ └─────────────┴────────────────┴──────────────┘           │
│                                                             │
│ ┌───────────────────────────────────────────────────────┐ │
│ │ MAPPING ACTIONS                                       │ │
│ │                                                       │ │
│ │ Selected: Drawing #1 "70±0.6"                        │ │
│ │                                                       │ │
│ │ Map To:                                              │ │
│ │   ☑ Nomenclature #1 "Overall Length"                │ │
│ │   ☑ LIR #1 "Total Length"                           │ │
│ │                                                       │ │
│ │ Relationship Type: [Drawing → Nomenclature]         │ │
│ │                                                       │ │
│ │ Explanation (optional):                              │ │
│ │ [Both specify overall length dimension with ±0.6 tol]│ │
│ │                                                       │ │
│ │ [Create Mapping] [Clear Selection]                   │ │
│ └───────────────────────────────────────────────────────┘ │
│                                                             │
│ ┌───────────────────────────────────────────────────────┐ │
│ │ EXISTING MAPPINGS (5)        [All ▼] [Confirmed ▼]  │ │
│ │                                                       │ │
│ │ ◆ Drawing #1 ←→ Nomenclature #1 ←→ LIR #1           │ │
│ │   "Overall Length"                                    │ │
│ │   Status: ✓ CONFIRMED by Jane Doe (Engineer)        │ │
│ │   Created: 2024-01-15 10:30                          │ │
│ │   [View Details] [History]                           │ │
│ │                                                       │ │
│ │ ◇ Drawing #2 ←→ Nomenclature #2                      │ │
│ │   "Bearing Diameter"                                  │ │
│ │   Status: ⏳ UNCONFIRMED                             │ │
│ │   Created: 2024-01-15 11:00                          │ │
│ │   [Review] [Delete]                                  │ │
│ │                                                       │ │
│ └───────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### Component Hierarchy

```
SksWorkspace
  └─ SksCharacteristicMappingPanel (new)
      ├─ CharacteristicSourceManager (new)
      │   ├─ AddNomenclatureDialog
      │   ├─ AddLirCharacteristicDialog
      │   └─ ImportDrawingCandidatesButton
      ├─ CharacteristicColumnList (new) × 3
      │   ├─ DrawingCharacteristicCard
      │   ├─ NomenclatureCharacteristicCard
      │   └─ LirCharacteristicCard
      ├─ MappingActionPanel (new)
      │   └─ CreateMappingForm
      └─ MappingListPanel (new)
          ├─ MappingCard × N
          └─ MappingReviewDialog
```

---

## 7. Implementation Phases

### Phase 1: Database and Backend (Days 1-3)
1. Create Prisma migration with new tables
2. Implement backend controllers:
   - `characteristicSourceController.ts`
   - `characteristicController.ts`
   - `characteristicMappingController.ts`
3. Implement authorization policies
4. Create routes and wire to app
5. Test API endpoints

### Phase 2: Frontend Core (Days 4-6)
1. Create TypeScript types
2. Implement `SksCharacteristicMappingPanel.tsx`
3. Implement characteristic list components
4. Implement basic mapping creation
5. Test characteristic display and selection

### Phase 3: Mapping Workflow (Days 7-9)
1. Implement mapping creation logic
2. Implement mapping review workflow
3. Implement status management
4. Add filters and search
5. Test complete workflow

### Phase 4: Polish and Testing (Days 10-11)
1. Add validation and error handling
2. Implement history tracking
3. Add loading states and feedback
4. Integration testing
5. Documentation

---

## 8. Key Design Decisions

### 1. **Source Documents: Manual Entry vs Extraction**
**Decision:** Start with manual entry, add document extraction later
**Rationale:** No source documents found in project, manual entry ensures data accuracy

### 2. **Characteristic Unification**
**Decision:** Single `Characteristic` table for all source types
**Rationale:** Simplifies mapping relationships, reduces JOIN complexity

### 3. **Many-to-Many Mappings**
**Decision:** Support via separate `CharacteristicMapping` junction table
**Rationale:** Flexible, supports complex relationships, preserves history

### 4. **Status Model**
**Decision:** UNMAPPED → SUGGESTED → UNCONFIRMED → CONFIRMED/REJECTED
**Rationale:** Clear workflow, distinguishes AI suggestions from human decisions

### 5. **Review History**
**Decision:** Separate `CharacteristicMappingReview` table with sequence
**Rationale:** Preserves audit trail, doesn't overwrite previous decisions

### 6. **Drawing Candidates**
**Decision:** Link via `Characteristic.drawingCandidateId`
**Rationale:** Preserves original candidate data, allows unmapped candidates

---

## 9. Data Limitations and Assumptions

### Limitations
1. ❌ **No nomenclature source document** found in project
2. ❌ **No LIR document** found in project
3. ❌ **No example data** for 19 nomenclature + 29 LIR characteristics
4. ❌ **No document extraction service** for external PDFs

### Assumptions
1. ✅ Nomenclature characteristics will be **manually entered** initially
2. ✅ LIR characteristics will be **manually entered** initially
3. ✅ Characteristic numbering follows **engineering conventions** (1, 2, 2a, 3.1, etc.)
4. ✅ One drawing can have **multiple analyzed pages**
5. ✅ Mappings are **workspace-scoped** (not global)
6. ✅ Engineers are responsible for **verifying all mappings**

### Future Extensibility
- Document upload and extraction API
- PDF parsing for nomenclature/LIR tables
- AI-suggested mappings (optional)
- Cross-workspace mapping templates

---

## 10. Validation Rules

### Characteristic Creation
- ✅ Description required (non-empty)
- ✅ Source type must be valid enum
- ✅ Characteristic number format validated per source type
- ✅ User must have workspace access
- ✅ Drawing candidates must exist and be reviewed

### Mapping Creation
- ✅ Both characteristics must exist
- ✅ Characteristics must be from compatible source types
- ✅ Duplicate mappings prevented (unique constraint)
- ✅ Cannot map characteristic to itself
- ✅ User must have workspace access

### Mapping Review
- ✅ Only ENGINEER or ADMIN roles
- ✅ User must have workspace access
- ✅ Comment length limit (2000 chars)
- ✅ Sequential review numbers enforced

---

## 11. Testing Strategy

### Unit Tests
- Characteristic CRUD operations
- Mapping creation logic
- Authorization policies
- Input validation

### Integration Tests
- Full mapping workflow
- Multi-user scenarios
- Status transitions
- History preservation

### Manual Testing Scenarios
1. Create nomenclature characteristics
2. Create LIR characteristics
3. Import drawing candidates
4. Map drawing → nomenclature
5. Map nomenclature → LIR
6. Review and confirm mappings
7. Test unmapped characteristic filters
8. Test mapping history
9. Test authorization rules
10. Test workspace isolation

---

## 12. Known Limitations

1. **No AI-suggested mappings** in initial version (manual only)
2. **No document upload** for nomenclature/LIR (manual entry)
3. **No cross-workspace mapping templates**
4. **No bulk operations** (map/unmap multiple at once)
5. **No mapping confidence scores** (future enhancement)
6. **No automatic duplicate detection** across sources

---

## 13. Next Steps

1. ✅ **Audit complete** - Architecture documented
2. ⏳ **Schema design** - Prisma migration ready for review
3. ⏳ **Backend implementation** - Controllers and routes
4. ⏳ **Frontend implementation** - UI components
5. ⏳ **Testing** - Integration and manual tests
6. ⏳ **Documentation** - API docs and user guide

**Awaiting approval to proceed with Prisma migration.**
