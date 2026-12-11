# Phase 3C: Characteristic Mapping - Quick Reference

## 🎯 What Is This?

**Phase 3C** implements a human-reviewable workflow for mapping relationships between:
1. **Drawing Characteristics** (from AI analysis)
2. **Part Nomenclature** (19 characteristics)
3. **LIR Inspection Characteristics** (29 characteristics)

**Purpose:** Establish traceable relationships showing which drawing specs correspond to which nomenclature and inspection requirements.

---

## 📊 Database Schema (4 New Tables)

```
┌─────────────────────────────────────────────────────────────┐
│ CharacteristicSource                                        │
│ ─────────────────────                                       │
│ Stores metadata about source documents                      │
│ (nomenclature, LIR, drawing, manual entries)               │
│                                                             │
│ • id (UUID)                                                 │
│ • sksWorkspaceId → SksWorkspace                            │
│ • sourceType (NOMENCLATURE | LIR | DRAWING | MANUAL)       │
│ • documentName                                              │
│ • documentPath (optional)                                   │
│ • revision (optional)                                       │
│ • uploadedById → User (optional)                           │
│ • createdAt                                                 │
└─────────────────────────────────────────────────────────────┘
                           ↓ has many
┌─────────────────────────────────────────────────────────────┐
│ Characteristic                                              │
│ ──────────────                                              │
│ Unified storage for all characteristic types               │
│                                                             │
│ • id (UUID)                                                 │
│ • sourceId → CharacteristicSource                          │
│ • sourceType (NOMENCLATURE | LIR | DRAWING)                │
│ • characteristicNumber ("1", "2a", "3.1")                  │
│ • description                                               │
│ • specification (nominal, tolerance, etc.)                  │
│ • unit                                                      │
│ • pageReference                                             │
│ • locationReference (view, section, detail)                 │
│ • drawingCandidateId → EngineeringAnalysisCandidate (unique)│
│ • metadata (JSON)                                           │
│ • createdById → User                                        │
│ • createdAt                                                 │
└─────────────────────────────────────────────────────────────┘
                           ↓ many-to-many
┌─────────────────────────────────────────────────────────────┐
│ CharacteristicMapping                                       │
│ ─────────────────────                                       │
│ Relationship between two characteristics                    │
│                                                             │
│ • id (UUID)                                                 │
│ • sksWorkspaceId → SksWorkspace                            │
│ • fromCharacteristicId → Characteristic                    │
│ • toCharacteristicId → Characteristic                      │
│ • mappingType (DRAWING_TO_NOMENCLATURE, etc.)              │
│ • status (UNMAPPED | SUGGESTED | UNCONFIRMED | CONFIRMED)  │
│ • explanation                                               │
│ • createdById → User                                        │
│ • createdAt                                                 │
│ • UNIQUE(fromCharacteristicId, toCharacteristicId)         │
└─────────────────────────────────────────────────────────────┘
                           ↓ has many
┌─────────────────────────────────────────────────────────────┐
│ CharacteristicMappingReview                                 │
│ ───────────────────────────                                 │
│ Review and approval history                                 │
│                                                             │
│ • id (UUID)                                                 │
│ • mappingId → CharacteristicMapping                        │
│ • reviewerId → User                                         │
│ • sequence (review number)                                  │
│ • decision (CONFIRM | REJECT | REQUEST_CLARIFICATION)      │
│ • comment                                                   │
│ • createdAt                                                 │
│ • UNIQUE(mappingId, sequence)                              │
└─────────────────────────────────────────────────────────────┘
```

---

## 🔄 Data Flow

### 1. Characteristic Import

```
DRAWING (Automatic)
  EngineeringAnalysisCandidate (reviewed)
    → Characteristic (sourceType: DRAWING, drawingCandidateId set)

NOMENCLATURE (Manual)
  User enters via UI
    → CharacteristicSource (sourceType: NOMENCLATURE)
    → Characteristic (sourceType: NOMENCLATURE)

LIR (Manual)
  User enters via UI
    → CharacteristicSource (sourceType: LIR)
    → Characteristic (sourceType: LIR)
```

### 2. Mapping Workflow

```
Step 1: User selects characteristics
  ↓
Step 2: User creates mapping
  ↓
Step 3: CharacteristicMapping (status: UNCONFIRMED)
  ↓
Step 4: ENGINEER reviews
  ↓
Step 5: CharacteristicMappingReview (decision: CONFIRM/REJECT)
  ↓
Step 6: Mapping status updated to CONFIRMED or REJECTED
  ↓
Step 7: History preserved
```

---

## 🎨 UI Layout

```
┌───────────────────────────────────────────────────────────────┐
│ [+ Add Nomenclature] [+ Add LIR] [Import Drawing Candidates] │
├─────────────┬──────────────────┬──────────────────────────────┤
│  DRAWING    │  NOMENCLATURE    │         LIR                  │
│  15 items   │   19 items       │      29 items                │
├─────────────┼──────────────────┼──────────────────────────────┤
│ [Filter ▼]  │ [Filter ▼]       │ [Filter ▼]                   │
│ ☑ Mapped    │ ☑ Mapped         │ ☑ Mapped                     │
│ ☐ Unmapped  │ ☐ Unmapped       │ ☐ Unmapped                   │
│             │                  │                              │
│ ◉ 1.        │ ☐ 1.             │ ☐ 1.                         │
│   70±0.6    │   Overall Length │   Total Length               │
│   Overall   │   Nominal: 70mm  │   Spec: 70±0.6               │
│   Length    │   Tolerance: ±0.6│   Method: Caliper            │
│   Page 1    │   Source: Page 2 │   Source: LIR Table 1        │
│   SECTION A │                  │                              │
│   ✓ Reviewed│                  │                              │
│             │                  │                              │
│ ☐ 2.        │ ☐ 2.             │ ☐ 2.                         │
│   Ø40 +3    │   Bearing Dia    │   Shaft Diameter             │
│   Diameter  │   ...            │   ...                        │
│   ...       │                  │                              │
├─────────────┴──────────────────┴──────────────────────────────┤
│ MAPPING ACTIONS                                               │
│                                                               │
│ Selected: Drawing #1 "70±0.6"                                │
│ Map To: ☑ Nomenclature #1  ☑ LIR #1                         │
│ Relationship Type: [Drawing → Nomenclature ▼]                │
│ Explanation: Both specify overall length with ±0.6 tolerance │
│                                                               │
│ [Create Mapping] [Clear Selection]                            │
├───────────────────────────────────────────────────────────────┤
│ EXISTING MAPPINGS (5)        [All ▼] [Confirmed ▼]          │
│                                                               │
│ ◆ Drawing #1 ↔ Nomenclature #1 ↔ LIR #1                     │
│   "Overall Length"                                            │
│   Status: ✓ CONFIRMED by Jane Doe (Engineer)                │
│   Created: 2024-01-15 10:30                                  │
│   [View Details] [History]                                    │
│                                                               │
│ ◇ Drawing #2 ↔ Nomenclature #2                               │
│   "Bearing Diameter"                                          │
│   Status: ⏳ UNCONFIRMED                                     │
│   Created: 2024-01-15 11:00                                  │
│   [Review] [Delete]                                           │
└───────────────────────────────────────────────────────────────┘
```

---

## 🔐 Authorization Matrix

| Action | ADMIN | ENGINEER | INSPECTOR | VIEWER |
|--------|:-----:|:--------:|:---------:|:------:|
| **View** characteristics | ✅ | ✅ | ✅ | ✅ |
| **Create** characteristics | ✅ | ✅ | ✅ | ❌ |
| **Edit** characteristics | ✅ | ✅ | Creator | ❌ |
| **Delete** characteristics | ✅ | Admin | Admin | ❌ |
| **Create** mappings | ✅ | ✅ | ✅ | ❌ |
| **Review/Confirm** mappings | ✅ | ✅ | ❌ | ❌ |
| **Delete** mappings | ✅ | Admin | Admin | ❌ |

**Key Rule:** Only ENGINEER and ADMIN can confirm or reject mappings.

---

## 📡 API Endpoints (12 Total)

### Sources (4 endpoints)
```
GET    /api/sks/workspaces/:workspaceId/sources
POST   /api/sks/workspaces/:workspaceId/sources
GET    /api/sks/workspaces/:workspaceId/sources/:sourceId
DELETE /api/sks/workspaces/:workspaceId/sources/:sourceId
```

### Characteristics (5 endpoints)
```
GET    /api/sks/workspaces/:workspaceId/characteristics
       ?sourceType=NOMENCLATURE&status=unmapped
POST   /api/sks/workspaces/:workspaceId/characteristics
GET    /api/sks/workspaces/:workspaceId/characteristics/:id
PUT    /api/sks/workspaces/:workspaceId/characteristics/:id
DELETE /api/sks/workspaces/:workspaceId/characteristics/:id
```

### Mappings (5 endpoints)
```
GET    /api/sks/workspaces/:workspaceId/mappings
       ?status=CONFIRMED&mappingType=DRAWING_TO_NOMENCLATURE
POST   /api/sks/workspaces/:workspaceId/mappings
GET    /api/sks/workspaces/:workspaceId/mappings/:id
DELETE /api/sks/workspaces/:workspaceId/mappings/:id

POST   /api/sks/workspaces/:workspaceId/mappings/:id/reviews
```

---

## ✅ Validation Rules

### Characteristic Creation
```typescript
{
  description: required, non-empty string
  sourceType: enum("NOMENCLATURE", "LIR", "DRAWING")
  characteristicNumber: optional, format validated
  specification: optional string
  unit: optional string
  metadata: valid JSON object
}
```

### Mapping Creation
```typescript
{
  fromCharacteristicId: required, must exist
  toCharacteristicId: required, must exist, cannot equal from
  mappingType: enum("DRAWING_TO_NOMENCLATURE", "NOMENCLATURE_TO_LIR", "DRAWING_TO_LIR")
  status: defaults to "UNCONFIRMED"
  explanation: optional, max 2000 chars
}
```

### Mapping Review
```typescript
{
  decision: enum("CONFIRM", "REJECT", "REQUEST_CLARIFICATION")
  comment: optional, max 2000 chars
  reviewer: must be ENGINEER or ADMIN
  sequence: auto-incremented per mapping
}
```

---

## 🚦 Status Model

```
UNMAPPED
  ↓ (user creates mapping)
UNCONFIRMED
  ↓ (engineer reviews)
CONFIRMED  or  REJECTED
```

**Status Colors:**
- 🟢 CONFIRMED - Green
- 🟡 UNCONFIRMED - Yellow
- 🔴 REJECTED - Red
- ⚪ UNMAPPED - Grey

---

## 🛡️ Engineering Safeguards

### What We DO ✅
- ✅ Preserve all original source data
- ✅ Support unmapped characteristics
- ✅ Require human approval for mappings
- ✅ Track complete review history
- ✅ Enforce role-based permissions
- ✅ Prevent duplicate mappings
- ✅ Allow corrections without destroying history

### What We DON'T DO ❌
- ❌ Auto-approve AI suggestions
- ❌ Invent nomenclature or LIR specs
- ❌ Overwrite original data
- ❌ Delete unmapped characteristics
- ❌ Allow INSPECTOR to approve
- ❌ Hide rejected mappings
- ❌ Force every characteristic to be mapped

---

## 📂 Files Created

### Documentation (3 files)
```
docs/
├── PHASE_3C_CHARACTERISTIC_MAPPING_PLAN.md     (10,000+ words)
├── PHASE_3C_IMPLEMENTATION_SUMMARY.md           (5,000+ words)
└── PHASE_3C_QUICK_REFERENCE.md                  (this file)
```

### Database (2 files)
```
backend/prisma/
├── schema.prisma                                (updated with 4 models)
└── migrations/
    └── add_characteristic_mapping_schema.sql    (migration script)
```

---

## ⏱️ Implementation Timeline

### Phase 1: Backend (3-4 days)
- Run Prisma migration
- Create 3 controllers
- Create 3 route files
- Create authorization policies
- Write unit tests

### Phase 2: Frontend Core (3-4 days)
- Create TypeScript types
- Create main mapping panel
- Create characteristic lists
- Create add/edit dialogs
- Test display and selection

### Phase 3: Mapping Workflow (2-3 days)
- Create mapping actions
- Create review dialog
- Implement status management
- Add filters
- Test complete workflow

### Phase 4: Polish (2-3 days)
- Validation and error handling
- Loading states
- Integration tests
- Manual testing
- Documentation

**Total:** 10-14 days (2-3 weeks)

---

## 🎯 Success Criteria

### Must Have ✅
- [ ] Manual entry of nomenclature
- [ ] Manual entry of LIR
- [ ] Import reviewed drawing candidates
- [ ] Create one-to-one mappings
- [ ] Create one-to-many mappings
- [ ] Create many-to-one mappings
- [ ] Display unmapped characteristics
- [ ] ENGINEER can confirm/reject
- [ ] INSPECTOR cannot approve
- [ ] Preserve review history
- [ ] Status indicators
- [ ] Workspace isolation

---

## 🚀 Next Steps

1. ✅ **Review schema design**
2. ✅ **Approve API endpoints**
3. ✅ **Approve UI mockups**
4. ⏳ **Run database migration** (needs approval)
5. ⏳ **Begin backend implementation**
6. ⏳ **Begin frontend implementation**
7. ⏳ **Testing and QA**
8. ⏳ **Deploy to production**

---

## ❓ FAQs

**Q: Where are the 19 nomenclature characteristics?**  
A: Not found in project. Manual entry required initially.

**Q: Where are the 29 LIR characteristics?**  
A: Not found in project. Manual entry required initially.

**Q: Can AI suggest mappings?**  
A: Not in Phase 3C. Manual only. Future enhancement.

**Q: Can INSPECTOR approve mappings?**  
A: No. Only ENGINEER and ADMIN can approve.

**Q: What happens to unmapped characteristics?**  
A: They remain visible and can be mapped later.

**Q: Can I map one drawing to multiple LIR?**  
A: Yes. One-to-many supported.

**Q: Can multiple drawings map to one nomenclature?**  
A: Yes. Many-to-one supported.

**Q: What if I reject a mapping by mistake?**  
A: Create a new mapping. Old rejection preserved in history.

**Q: Can I delete a confirmed mapping?**  
A: Only ADMIN can delete mappings.

**Q: How do I import drawing candidates?**  
A: They auto-import from reviewed Engineering Analysis candidates.

---

**Status:** 📋 Ready for Implementation  
**Version:** 1.0  
**Last Updated:** 2024-01-XX
