# Engineering Analysis Migration - Quick Start

## Status
✅ **Ready for Execution**  
⏳ **Awaiting Approval**

## What This Migration Does
Adds 3 database tables to support persistent engineering analysis:
- `EngineeringAnalysisRun` - Stores each AI-assisted drawing analysis
- `EngineeringAnalysisCandidate` - Individual dimension classifications
- `EngineeringAnalysisReview` - Append-only human review history

## Safety
- ✅ **Additive only** (no changes to existing tables)
- ✅ **Zero data loss risk** (all existing data preserved)
- ✅ **Automated backup** (timestamped backup created before migration)
- ✅ **Easy rollback** (single command to restore)
- ✅ **Verified by Prisma** (generated SQL matches schema exactly)

## Prerequisites
- [x] All code committed to `feature/sks-engineering-persistence` branch
- [x] Backend build passes: `npm run build` ✅
- [x] Policy tests pass: `npm run test:sks-workspace` (7/7) ✅
- [x] No users actively using the system
- [ ] Team notified of migration window

## Quick Execution (After Approval)

### Option 1: Automated Script
```powershell
# Review the migration analysis first
code migration-analysis.md

# Execute the automated migration script
.\EXECUTE-MIGRATION.ps1
```

The script will:
1. ✅ Verify database state
2. ✅ Create timestamped backup
3. ✅ Verify backup integrity
4. ✅ Generate migration SQL
5. ✅ Show SQL for review (requires confirmation)
6. ✅ Apply migration
7. ✅ Verify database integrity
8. ✅ Verify data preservation
9. ✅ Run build and tests
10. ✅ Provide success summary

### Option 2: Manual Execution
See detailed commands in `migration-analysis.md` Section 8.8.

## Post-Migration
1. Restart backend: `cd backend && npm run dev`
2. Verify engineering analysis works in SKS workspace
3. Run E2E test scenario (see migration-analysis.md Section 8.6)

## If Issues Occur
Rollback command (provided by script):
```powershell
Copy-Item "backend/prisma/dev-feature.db.phase3b2-TIMESTAMP.sqlite" "backend/prisma/dev-feature.db" -Force
```

## Documentation
- **Full Analysis**: `migration-analysis.md` (1,234 lines, comprehensive)
- **This File**: Quick reference for execution
- **Execution Script**: `EXECUTE-MIGRATION.ps1` (automated with safety checks)

## Migration Details
| Aspect | Value |
|--------|-------|
| **New Tables** | 3 (EngineeringAnalysisRun, Candidate, Review) |
| **New Indexes** | 5 (optimized for queries) |
| **New Columns** | 38 total (across 3 tables) |
| **Modified Tables** | 0 (additive only) |
| **Data Loss Risk** | Zero |
| **Estimated Time** | <1 minute (migration), 15-30 min (full verification) |
| **Downtime** | Minimal (optional: can run with users online) |
| **Reversibility** | 100% (backup + rollback script) |

## Success Criteria
After migration completes:
- [ ] Database integrity check passes
- [ ] Foreign key check passes (no violations)
- [ ] 11 tables present (8 existing + 3 new)
- [ ] 5 new indexes created
- [ ] Existing data counts unchanged
- [ ] Backend build passes
- [ ] Tests pass (7/7)
- [ ] Can create SKS session
- [ ] Can run engineering analysis
- [ ] Candidates display correctly
- [ ] Can submit reviews
- [ ] Reviews persist across reloads

## Support
If migration fails or issues occur:
1. Script automatically restores backup
2. Check `migration-analysis.md` Section 8.7 for rollback procedure
3. Database will be in pre-migration state
4. No data will be lost

## Questions Before Proceeding?
Review `migration-analysis.md` for:
- Complete Prisma model definitions (Section 8.1)
- Exact SQL to be executed (Section 8.2)
- Detailed table explanations (Section 8.3)
- Complete test plan (Section 8.6)
- Risk assessment (Section 9)

**The migration package is ready. Awaiting your approval to execute.**
