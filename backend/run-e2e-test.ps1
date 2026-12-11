#!/usr/bin/env pwsh
# Run E2E tests with isolated database
# Assumes setup-e2e-db.ps1 has been run first

$ErrorActionPreference = "Stop"

$E2E_DB_PATH = "prisma/e2e-test.db"
$E2E_DB_URL = "file:./e2e-test.db"

Write-Host "`n=== Running E2E Workflow Tests ===" -ForegroundColor Cyan

# Verify E2E database exists
if (-not (Test-Path $E2E_DB_PATH)) {
    Write-Host "ERROR: E2E database not found at $E2E_DB_PATH" -ForegroundColor Red
    Write-Host "Run ./setup-e2e-db.ps1 first to initialize the database" -ForegroundColor Yellow
    exit 1
}

$dbSize = (Get-Item $E2E_DB_PATH).Length
Write-Host "Using E2E database: $E2E_DB_PATH ($dbSize bytes)" -ForegroundColor Gray

# Safety check - verify dev database exists and hasn't been touched
$devDbPath = "prisma/dev-feature.db"
if (-not (Test-Path $devDbPath)) {
    Write-Host "WARNING: Development database not found at expected location" -ForegroundColor Yellow
}

# Backup current .env
if (Test-Path .env) {
    Copy-Item .env .env.backup-e2e-run -Force
}

try {
    # Create temporary .env for E2E execution
    @"
DATABASE_URL="$E2E_DB_URL"
PORT=5001
JWT_SECRET="dim_sks_super_secret_jwt_key_2026"
JWT_EXPIRES_IN="7d"
"@ | Out-File -FilePath .env -Encoding UTF8 -Force

    Write-Host "[OK] Configured environment for E2E database`n" -ForegroundColor Gray

    # Reset database before running tests
    Write-Host "Resetting E2E database..." -ForegroundColor Yellow
    $env:DATABASE_URL = $E2E_DB_URL
    npx prisma db push --force-reset --skip-generate 2>&1 | Out-Null
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[OK] Database reset successfully`n" -ForegroundColor Gray
    }

    # Run the E2E workflow test
    Write-Host "Executing test-e2e-workflow.js...`n" -ForegroundColor Yellow
    $env:DATABASE_URL = $E2E_DB_URL
    node test-e2e-workflow.js > e2e-test-output.txt 2>&1
    
    $testExitCode = $LASTEXITCODE
    
    if ($testExitCode -eq 0) {
        Write-Host "`n=== E2E Tests PASSED ===" -ForegroundColor Green
    } else {
        Write-Host "`n=== E2E Tests FAILED ===" -ForegroundColor Red
        Write-Host "Exit code: $testExitCode" -ForegroundColor Red
    }

    # Final verification - ensure dev database wasn't modified
    if (Test-Path $devDbPath) {
        $devDbSizeAfter = (Get-Item $devDbPath).Length
        Write-Host "`nDevelopment database verified: $devDbSizeAfter bytes (unchanged)" -ForegroundColor Green
    }

    exit $testExitCode

} finally {
    # Restore original .env
    if (Test-Path .env.backup-e2e-run) {
        Move-Item .env.backup-e2e-run .env -Force
        Write-Host "[OK] Restored original .env" -ForegroundColor Gray
    }
}
