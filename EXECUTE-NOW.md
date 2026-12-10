# Execute Corrected Migration - Quick Guide

**Status:** ✅ Ready to execute  
**Script:** `APPLY-CORRECTED-MIGRATION.ps1` (simplified, syntax validated)

---

## What This Script Does

1. ✅ Verifies database unchanged (hash check)
2. ✅ Records existing data counts
3. ✅ Creates SQLite backup
4. ✅ Displays SQL for review
5. ✅ Applies `migration-phase3b2-corrected.sql` (already tested on disposable DB)
6. ✅ **Immediately validates schema changed** (prevents empty transaction)
7. ✅ Runs comprehensive validation (integrity, foreign keys, new tables, data preservation)
8. ✅ Runs Prisma validation
9. ✅ Creates migration log

---

## Execute Now

```powershell
cd d:\Dim-SKS
.\APPLY-CORRECTED-MIGRATION.ps1
```

### Expected Prompts

**1. Hash Warning (if hash changed):**
```
WARNING: Database hash does not match expected!
Continue anyway? (yes/no):
```
Type `yes` if you've made no changes since failure, or `no` to abort and investigate.

**2. SQL Review:**
```
Review SQL above. Apply to production database? (yes/no):
```
Review the displayed SQL, then type `yes` to proceed.

### Expected Output

```
============================================================
SKS Engineering Analysis Migration - CORRECTED
============================================================

[Step 1/9] Pre-flight checks
Current database hash: 5ECDF8126A921B39C392F5300B86C5414340027F207E5D98EAD6B05E41E81F88
Pre-flight checks: OK

[Step 2/9] Verify current schema
Current table count: 8
Current schema: OK

[Step 3/9] Record existing data counts
  InspectionSession: 1
  Measurement: 27
  User: 1
  Drawing: [count]
Data counts recorded: OK

[Step 4/9] Create backup
Backup created: backend/prisma/dev-feature.db.corrected-{timestamp}.sqlite
Backup size: 118784 bytes
Backup: OK

[Step 5/9] Verify backup integrity
Backup integrity: OK

[Step 6/9] Display SQL for review
[SQL displayed]

Review SQL above. Apply to production database? (yes/no): yes

[Step 7/9] Apply migration
Executing transactional SQL...
SQLite exit code: 0
Table count after migration: 11
Migration executed: OK

[Step 8/9] Validate migration
Database integrity: OK
Foreign keys: OK
Verifying new tables...
  - EngineeringAnalysisRun : OK
  - EngineeringAnalysisCandidate : OK
  - EngineeringAnalysisReview : OK
Verifying data preservation...
  - InspectionSession: 1 (unchanged)
  - Measurement: 27 (unchanged)
  - User: 1 (unchanged)
  - Drawing: [count] (unchanged)
Validation: PASSED

[Step 9/9] Prisma verification
Prisma validate: OK
Prisma generate: OK
Prisma verification: PASSED

============================================================
MIGRATION COMPLETED SUCCESSFULLY!
============================================================

Summary:
  - 3 new tables created
  - 5 new indexes created
  - All data preserved
  - Prisma validation passed

Backup: backend/prisma/dev-feature.db.corrected-{timestamp}.sqlite
Log: MIGRATION-LOG-CORRECTED-{timestamp}.txt

Next steps:
  1. cd backend && npm run build
  2. npm run test:sks-workspace
  3. npm run test:sks-integration
  4. npm run dev
```

---

## If Migration Fails

The script will:
1. Display clear error message
2. Exit immediately
3. Preserve backup file
4. Provide rollback command

**Transaction rollback is automatic** — if SQL fails, database is unchanged.

---

## Rollback (If Needed After Success)

```powershell
cd d:\Dim-SKS\backend\prisma
Copy-Item dev-feature.db.corrected-{timestamp}.sqlite dev-feature.db -Force
```

Replace `{timestamp}` with actual timestamp from backup file.

---

## Key Differences from Failed Script

| Aspect | Failed Script | New Script |
|--------|--------------|------------|
| **SQL Generation** | Generated inline (newlines collapsed) | Uses pre-tested `migration-phase3b2-corrected.sql` |
| **Empty Transaction Detection** | Trusted exit code 0 | Checks table count immediately |
| **Complexity** | 630 lines, complex string handling | 300 lines, simple and direct |
| **Testing** | None (failed on first run) | SQL already tested on disposable DB |
| **Syntax** | PowerShell parse errors | Validated syntax ✅ |

---

## Why This Will Work

1. ✅ **SQL is pre-tested** — We already ran `migration-phase3b2-corrected.sql` on disposable database successfully
2. ✅ **No string interpolation** — Script uses `Get-Content -Raw` to preserve newlines exactly
3. ✅ **Immediate validation** — Checks table count right after migration (catches empty transaction)
4. ✅ **Syntax validated** — PowerShell parser confirmed no errors
5. ✅ **Simpler logic** — 300 lines vs 630, easier to debug

---

## Ready to Execute

```powershell
cd d:\Dim-SKS
.\APPLY-CORRECTED-MIGRATION.ps1
```

Type `yes` at the two prompts when you're ready.

---

**Last Updated:** 2025-06-15  
**Script:** `APPLY-CORRECTED-MIGRATION.ps1`  
**SQL:** `migration-phase3b2-corrected.sql` (tested ✅)  
**Status:** ✅ **READY**

---
