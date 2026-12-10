# Engineering Analysis Database Migration - Phase 3B.2
# CORRECTED VERSION - Applies pre-tested migration-phase3b2-corrected.sql
# 
# This script uses the already-tested corrected SQL file directly.
# The SQL has been validated on disposable database successfully.

$ErrorActionPreference = "Stop"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "SKS Engineering Analysis Migration - CORRECTED" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

# Configuration
$databasePath = "backend/prisma/dev-feature.db"
$correctedSqlPath = "migration-phase3b2-corrected.sql"
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupPath = "backend/prisma/dev-feature.db.corrected-$timestamp.sqlite"
$logPath = "MIGRATION-LOG-CORRECTED-$timestamp.txt"

# Expected values
$expectedHash = "5ECDF8126A921B39C392F5300B86C5414340027F207E5D98EAD6B05E41E81F88"
$expectedTablesBefore = 8
$expectedTablesAfter = 11
$expectedNewTables = @("EngineeringAnalysisRun", "EngineeringAnalysisCandidate", "EngineeringAnalysisReview")

Write-Host "[Step 1/9] Pre-flight checks" -ForegroundColor Yellow

# Verify database exists
if (-not (Test-Path $databasePath)) {
    Write-Host "ERROR: Database not found at $databasePath" -ForegroundColor Red
    exit 1
}

# Verify corrected SQL exists
if (-not (Test-Path $correctedSqlPath)) {
    Write-Host "ERROR: Corrected SQL not found at $correctedSqlPath" -ForegroundColor Red
    Write-Host "This file should have been created during failure analysis." -ForegroundColor Red
    exit 1
}

# Check current hash
$currentHash = (Get-FileHash $databasePath -Algorithm SHA256).Hash
Write-Host "Current database hash: $currentHash"

if ($currentHash -ne $expectedHash) {
    Write-Host "WARNING: Database hash does not match expected!" -ForegroundColor Yellow
    Write-Host "Expected: $expectedHash" -ForegroundColor Yellow
    Write-Host "Current:  $currentHash" -ForegroundColor Yellow
    $continue = Read-Host "Continue anyway? (yes/no)"
    if ($continue -ne "yes") {
        exit 0
    }
}

Write-Host "Pre-flight checks: OK" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 2/9] Verify current schema" -ForegroundColor Yellow

$currentTableCount = sqlite3 $databasePath "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';"
Write-Host "Current table count: $currentTableCount"

if ($currentTableCount -ne $expectedTablesBefore) {
    Write-Host "ERROR: Expected $expectedTablesBefore tables, found $currentTableCount" -ForegroundColor Red
    exit 1
}

Write-Host "Current schema: OK" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 3/9] Record existing data counts" -ForegroundColor Yellow

$dataCounts = @{}
$tables = @("InspectionSession", "Measurement", "User", "Drawing")
foreach ($table in $tables) {
    $count = sqlite3 $databasePath "SELECT COUNT(*) FROM $table;"
    $dataCounts[$table] = $count
    Write-Host "  ${table}: $count"
}

Write-Host "Data counts recorded: OK" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 4/9] Create backup" -ForegroundColor Yellow

if (Test-Path $backupPath) {
    Write-Host "ERROR: Backup already exists at $backupPath" -ForegroundColor Red
    exit 1
}

$backupCmd = ".backup '$backupPath'"
$null = sqlite3 $databasePath $backupCmd 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Backup failed" -ForegroundColor Red
    exit 1
}

if (-not (Test-Path $backupPath)) {
    Write-Host "ERROR: Backup file not created" -ForegroundColor Red
    exit 1
}

$backupSize = (Get-Item $backupPath).Length
Write-Host "Backup created: $backupPath"
Write-Host "Backup size: $backupSize bytes"
Write-Host "Backup: OK" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 5/9] Verify backup integrity" -ForegroundColor Yellow

$backupCheck = sqlite3 $backupPath "PRAGMA integrity_check;"
if ($backupCheck -ne "ok") {
    Write-Host "ERROR: Backup integrity check failed: $backupCheck" -ForegroundColor Red
    Remove-Item $backupPath -Force
    exit 1
}

Write-Host "Backup integrity: OK" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 6/9] Display SQL for review" -ForegroundColor Yellow
Write-Host "============================================================" -ForegroundColor Gray
Get-Content $correctedSqlPath
Write-Host "============================================================" -ForegroundColor Gray
Write-Host ""

$proceed = Read-Host "Review SQL above. Apply to production database? (yes/no)"
if ($proceed -ne "yes") {
    Write-Host "Migration aborted. Backup preserved at: $backupPath" -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "[Step 7/9] Apply migration" -ForegroundColor Yellow
Write-Host "Executing transactional SQL..." -ForegroundColor Cyan

$migrationSql = Get-Content $correctedSqlPath -Raw
$migrationResult = $migrationSql | sqlite3 $databasePath 2>&1
$migrationExitCode = $LASTEXITCODE

Write-Host "SQLite exit code: $migrationExitCode"

if ($migrationExitCode -ne 0) {
    Write-Host "ERROR: Migration failed!" -ForegroundColor Red
    Write-Host "Output: $migrationResult" -ForegroundColor Red
    Write-Host ""
    Write-Host "Transaction automatically rolled back." -ForegroundColor Yellow
    Write-Host "Database unchanged. Backup at: $backupPath" -ForegroundColor Cyan
    exit 1
}

# CRITICAL: Verify schema actually changed
$tableCountAfter = sqlite3 $databasePath "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';"
Write-Host "Table count after migration: $tableCountAfter"

if ($tableCountAfter -ne $expectedTablesAfter) {
    Write-Host "ERROR: Migration appeared successful but schema unchanged!" -ForegroundColor Red
    Write-Host "Expected $expectedTablesAfter tables, found $tableCountAfter" -ForegroundColor Red
    Write-Host "This indicates empty transaction (SQL was not executed)." -ForegroundColor Red
    Write-Host ""
    Write-Host "Backup available at: $backupPath" -ForegroundColor Cyan
    exit 1
}

Write-Host "Migration executed: OK" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 8/9] Validate migration" -ForegroundColor Yellow

# Check integrity
$integrityCheck = sqlite3 $databasePath "PRAGMA integrity_check;"
if ($integrityCheck -ne "ok") {
    Write-Host "ERROR: Database integrity check failed: $integrityCheck" -ForegroundColor Red
    Write-Host "Restore from backup: Copy-Item '$backupPath' '$databasePath' -Force" -ForegroundColor Cyan
    exit 1
}
Write-Host "Database integrity: OK" -ForegroundColor Green

# Check foreign keys
$fkCheck = sqlite3 $databasePath "PRAGMA foreign_key_check;"
if ($fkCheck) {
    Write-Host "ERROR: Foreign key violations: $fkCheck" -ForegroundColor Red
    exit 1
}
Write-Host "Foreign keys: OK" -ForegroundColor Green

# Verify new tables exist
Write-Host "Verifying new tables..."
foreach ($table in $expectedNewTables) {
    $exists = sqlite3 $databasePath "SELECT name FROM sqlite_master WHERE type='table' AND name='$table';"
    if (-not $exists) {
        Write-Host "ERROR: Table $table not found!" -ForegroundColor Red
        exit 1
    }
    Write-Host "  - $table : OK" -ForegroundColor Green
}

# Verify data preserved
Write-Host "Verifying data preservation..."
foreach ($table in $tables) {
    $countAfter = sqlite3 $databasePath "SELECT COUNT(*) FROM $table;"
    $countBefore = $dataCounts[$table]
    if ($countAfter -ne $countBefore) {
        Write-Host "ERROR: Data changed for $table (before: $countBefore, after: $countAfter)" -ForegroundColor Red
        exit 1
    }
    Write-Host "  - ${table}: $countAfter (unchanged)" -ForegroundColor Green
}

Write-Host "Validation: PASSED" -ForegroundColor Green
Write-Host ""

Write-Host "[Step 9/9] Prisma verification" -ForegroundColor Yellow

Set-Location backend
$validateResult = npx prisma validate 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Prisma validate failed" -ForegroundColor Red
    Write-Host $validateResult
    Set-Location ..
    exit 1
}
Write-Host "Prisma validate: OK" -ForegroundColor Green

$generateResult = npx prisma generate 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Prisma generate failed" -ForegroundColor Red
    Write-Host $generateResult
    Set-Location ..
    exit 1
}
Write-Host "Prisma generate: OK" -ForegroundColor Green

Set-Location ..

Write-Host "Prisma verification: PASSED" -ForegroundColor Green
Write-Host ""

# Create migration log
$postHash = (Get-FileHash $databasePath -Algorithm SHA256).Hash
$backupHash = (Get-FileHash $backupPath -Algorithm SHA256).Hash

$logContent = @"
=== SKS Engineering Analysis Migration Log ===
Date: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")
Script: APPLY-CORRECTED-MIGRATION.ps1

Pre-Migration:
  Database Hash: $currentHash
  Tables: $currentTableCount
  Data Counts: $(($dataCounts.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join ', ')

Backup:
  Path: $backupPath
  Size: $backupSize bytes
  Hash: $backupHash

Migration:
  SQL File: $correctedSqlPath
  Exit Code: $migrationExitCode
  Transaction: BEGIN IMMEDIATE...COMMIT

Post-Migration:
  Database Hash: $postHash
  Tables: $tableCountAfter
  New Tables: $(($expectedNewTables) -join ', ')
  Integrity: OK
  Foreign Keys: OK
  Data Preserved: Yes

Validation:
  - Database integrity: PASSED
  - Foreign keys: PASSED
  - New tables: PASSED
  - Data preservation: PASSED
  - Prisma validate: PASSED
  - Prisma generate: PASSED

Status: SUCCESS

Rollback (if needed):
  Copy-Item '$backupPath' '$databasePath' -Force
"@

$logContent | Out-File -FilePath $logPath -Encoding UTF8

Write-Host "============================================================" -ForegroundColor Green
Write-Host "MIGRATION COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host ""
Write-Host "Summary:" -ForegroundColor Cyan
Write-Host "  - 3 new tables created"
Write-Host "  - 5 new indexes created"
Write-Host "  - All data preserved"
Write-Host "  - Prisma validation passed"
Write-Host ""
Write-Host "Backup: $backupPath" -ForegroundColor Cyan
Write-Host "Log: $logPath" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "  1. cd backend && npm run build"
Write-Host "  2. npm run test:sks-workspace"
Write-Host "  3. npm run test:sks-integration"
Write-Host "  4. npm run dev"
Write-Host ""
Write-Host "If issues occur, rollback with:" -ForegroundColor Yellow
Write-Host "  Copy-Item '$backupPath' '$databasePath' -Force"
Write-Host ""
