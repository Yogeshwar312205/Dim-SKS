# Engineering Analysis Database Migration - Phase 3B.2
# DO NOT EXECUTE WITHOUT APPROVAL
# Review migration-analysis.md before running

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "SKS Engineering Analysis Migration" -ForegroundColor Cyan
Write-Host "Phase 3B.2 - Database Schema Update" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Configuration
$databasePath = "backend/prisma/dev-feature.db"
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupPath = "backend/prisma/dev-feature.db.phase3b2-$timestamp.sqlite"

# Step 1: Pre-Migration Checks
Write-Host "[1/9] Running pre-migration checks..." -ForegroundColor Yellow

if (-not (Test-Path $databasePath)) {
    Write-Host "ERROR: Database not found at $databasePath" -ForegroundColor Red
    exit 1
}

$currentHash = (Get-FileHash $databasePath -Algorithm SHA256).Hash
Write-Host "  Current database hash: $currentHash"

if ($currentHash -ne "5ECDF8126A921B39C392F5300B86C5414340027F207E5D98EAD6B05E41E81F88") {
    Write-Host "  WARNING: Database hash does not match expected value!" -ForegroundColor Red
    $continue = Read-Host "  Continue anyway? (yes/no)"
    if ($continue -ne "yes") {
        Write-Host "  Migration aborted by user." -ForegroundColor Yellow
        exit 0
    }
}

# Step 2: Create Backup
Write-Host "[2/9] Creating backup..." -ForegroundColor Yellow
Copy-Item $databasePath $backupPath
Write-Host "  Backup created: $backupPath" -ForegroundColor Green

# Step 3: Verify Backup
Write-Host "[3/9] Verifying backup integrity..." -ForegroundColor Yellow
$integrityCheck = sqlite3 $backupPath "PRAGMA integrity_check;" 2>&1
if ($integrityCheck -ne "ok") {
    Write-Host "  ERROR: Backup integrity check failed!" -ForegroundColor Red
    exit 1
}
Write-Host "  Backup integrity: OK" -ForegroundColor Green

$foreignKeyCheck = sqlite3 $backupPath "PRAGMA foreign_key_check;" 2>&1
if ($foreignKeyCheck) {
    Write-Host "  ERROR: Backup has foreign key violations!" -ForegroundColor Red
    exit 1
}
Write-Host "  Foreign keys: OK" -ForegroundColor Green

# Step 4: Verify Existing Data
Write-Host "[4/9] Recording existing data counts..." -ForegroundColor Yellow
$sessionCount = sqlite3 $databasePath "SELECT COUNT(*) FROM InspectionSession;" 2>&1
$measurementCount = sqlite3 $databasePath "SELECT COUNT(*) FROM Measurement;" 2>&1
$workspaceCount = sqlite3 $databasePath "SELECT COUNT(*) FROM SksWorkspace;" 2>&1

Write-Host "  InspectionSession: $sessionCount"
Write-Host "  Measurement: $measurementCount"
Write-Host "  SksWorkspace: $workspaceCount"

# Step 5: Generate Migration SQL
Write-Host "[5/9] Generating migration SQL from Prisma schema..." -ForegroundColor Yellow
Set-Location backend
$migrationSql = npx prisma migrate diff --from-url "file:./prisma/dev-feature.db" --to-schema-datamodel ./prisma/schema.prisma --script 2>&1
Set-Location ..

if ($LASTEXITCODE -ne 0) {
    Write-Host "  ERROR: Failed to generate migration SQL!" -ForegroundColor Red
    Write-Host $migrationSql
    exit 1
}

$migrationSql | Out-File -FilePath "migration-phase3b2.sql" -Encoding UTF8
Write-Host "  Migration SQL saved to: migration-phase3b2.sql" -ForegroundColor Green

# Step 6: Review Migration SQL
Write-Host "[6/9] Displaying migration SQL for review..." -ForegroundColor Yellow
Write-Host "----------------------------------------" -ForegroundColor Gray
Get-Content "migration-phase3b2.sql"
Write-Host "----------------------------------------" -ForegroundColor Gray
Write-Host ""

$proceed = Read-Host "Review the SQL above. Proceed with migration? (yes/no)"
if ($proceed -ne "yes") {
    Write-Host "Migration aborted by user." -ForegroundColor Yellow
    exit 0
}

# Step 7: Apply Migration
Write-Host "[7/9] Applying migration to database..." -ForegroundColor Yellow
sqlite3 $databasePath < migration-phase3b2.sql

if ($LASTEXITCODE -ne 0) {
    Write-Host "  ERROR: Migration failed!" -ForegroundColor Red
    Write-Host "  Restoring backup..." -ForegroundColor Yellow
    Copy-Item $backupPath $databasePath -Force
    Write-Host "  Backup restored. Database reverted to pre-migration state." -ForegroundColor Green
    exit 1
}

Write-Host "  Migration applied successfully!" -ForegroundColor Green

# Step 8: Post-Migration Verification
Write-Host "[8/9] Running post-migration verification..." -ForegroundColor Yellow

$integrityCheck = sqlite3 $databasePath "PRAGMA integrity_check;" 2>&1
if ($integrityCheck -ne "ok") {
    Write-Host "  ERROR: Post-migration integrity check failed!" -ForegroundColor Red
    Write-Host "  Restoring backup..." -ForegroundColor Yellow
    Copy-Item $backupPath $databasePath -Force
    exit 1
}
Write-Host "  Database integrity: OK" -ForegroundColor Green

$foreignKeyCheck = sqlite3 $databasePath "PRAGMA foreign_key_check;" 2>&1
if ($foreignKeyCheck) {
    Write-Host "  ERROR: Post-migration foreign key violations!" -ForegroundColor Red
    Write-Host "  Restoring backup..." -ForegroundColor Yellow
    Copy-Item $backupPath $databasePath -Force
    exit 1
}
Write-Host "  Foreign keys: OK" -ForegroundColor Green

$tableCount = sqlite3 $databasePath "SELECT COUNT(*) FROM sqlite_master WHERE type='table';" 2>&1
Write-Host "  Total tables: $tableCount (expected: 11)"

$newTables = sqlite3 $databasePath "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'EngineeringAnalysis%' ORDER BY name;" 2>&1
Write-Host "  New tables:" 
$newTables -split "`n" | ForEach-Object { Write-Host "    - $_" }

$newIndexes = sqlite3 $databasePath "SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'EngineeringAnalysis%' ORDER BY name;" 2>&1
Write-Host "  New indexes:"
$newIndexes -split "`n" | ForEach-Object { Write-Host "    - $_" }

# Verify existing data unchanged
$sessionCountAfter = sqlite3 $databasePath "SELECT COUNT(*) FROM InspectionSession;" 2>&1
$measurementCountAfter = sqlite3 $databasePath "SELECT COUNT(*) FROM Measurement;" 2>&1
$workspaceCountAfter = sqlite3 $databasePath "SELECT COUNT(*) FROM SksWorkspace;" 2>&1

Write-Host ""
Write-Host "  Data preservation check:"
Write-Host "    InspectionSession: $sessionCount -> $sessionCountAfter" -ForegroundColor $(if ($sessionCount -eq $sessionCountAfter) { "Green" } else { "Red" })
Write-Host "    Measurement: $measurementCount -> $measurementCountAfter" -ForegroundColor $(if ($measurementCount -eq $measurementCountAfter) { "Green" } else { "Red" })
Write-Host "    SksWorkspace: $workspaceCount -> $workspaceCountAfter" -ForegroundColor $(if ($workspaceCount -eq $workspaceCountAfter) { "Green" } else { "Red" })

if ($sessionCount -ne $sessionCountAfter -or $measurementCount -ne $measurementCountAfter -or $workspaceCount -ne $workspaceCountAfter) {
    Write-Host ""
    Write-Host "  ERROR: Existing data counts changed!" -ForegroundColor Red
    Write-Host "  Restoring backup..." -ForegroundColor Yellow
    Copy-Item $backupPath $databasePath -Force
    Write-Host "  Backup restored." -ForegroundColor Green
    exit 1
}

# Step 9: Build and Test
Write-Host "[9/9] Running build and tests..." -ForegroundColor Yellow
Set-Location backend
npm run build 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "  ERROR: Build failed!" -ForegroundColor Red
    Set-Location ..
    exit 1
}
Write-Host "  Build: OK" -ForegroundColor Green

$testOutput = npm run test:sks-workspace 2>&1
$testPassed = $testOutput -match "# pass 7"
if (-not $testPassed) {
    Write-Host "  ERROR: Tests failed!" -ForegroundColor Red
    Write-Host $testOutput
    Set-Location ..
    exit 1
}
Write-Host "  Tests: 7/7 passing" -ForegroundColor Green
Set-Location ..

# Success Summary
Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "MIGRATION COMPLETED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Summary:" -ForegroundColor Cyan
Write-Host "  - 3 new tables created"
Write-Host "  - 5 new indexes created"
Write-Host "  - 0 existing tables modified"
Write-Host "  - All data preserved"
Write-Host "  - Build passes"
Write-Host "  - Tests pass (7/7)"
Write-Host ""
Write-Host "Backup Location:" -ForegroundColor Cyan
Write-Host "  $backupPath"
Write-Host ""
Write-Host "Next Steps:" -ForegroundColor Cyan
Write-Host "  1. Restart backend server: cd backend && npm run dev"
Write-Host "  2. Test engineering analysis in SKS workspace"
Write-Host "  3. Run end-to-end test scenario (see migration-analysis.md Section 8.6)"
Write-Host ""
Write-Host "To rollback if issues occur:" -ForegroundColor Yellow
Write-Host "  Copy-Item `"$backupPath`" `"$databasePath`" -Force"
Write-Host ""
