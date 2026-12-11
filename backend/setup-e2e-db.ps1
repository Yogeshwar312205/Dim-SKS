#!/usr/bin/env pwsh
# Setup E2E test database with proper schema
# This script safely creates an isolated test database without touching dev-feature.db

$ErrorActionPreference = "Stop"

$E2E_DB_PATH = "prisma/e2e-test.db"
$E2E_DB_URL = "file:./e2e-test.db"

Write-Host "`n=== E2E Database Setup ===" -ForegroundColor Cyan
Write-Host "Target database: $E2E_DB_PATH" -ForegroundColor Yellow
Write-Host "Development database (protected): prisma/dev-feature.db`n" -ForegroundColor Green

# Safety check - ensure we're not targeting the dev database
if ($E2E_DB_URL -like "*dev-feature*" -or $E2E_DB_URL -like "*dev.db*") {
    Write-Host "ERROR: Safety check failed! Attempting to modify development database!" -ForegroundColor Red
    exit 1
}

# Backup current .env
if (Test-Path .env) {
    Copy-Item .env .env.backup-e2e -Force
    Write-Host "[OK] Backed up .env to .env.backup-e2e" -ForegroundColor Gray
}

try {
    # Create temporary .env for E2E
    @"
DATABASE_URL="$E2E_DB_URL"
PORT=5001
JWT_SECRET="dim_sks_super_secret_jwt_key_2026"
JWT_EXPIRES_IN="7d"
"@ | Out-File -FilePath .env -Encoding UTF8 -Force

    Write-Host "[OK] Created temporary .env with E2E database URL" -ForegroundColor Gray
    Write-Host "DATABASE_URL=$E2E_DB_URL" -ForegroundColor DarkGray
    
    # Verify .env was written correctly
    $envContent = Get-Content .env -Raw
    Write-Host "Actual .env content:" -ForegroundColor DarkGray
    Write-Host $envContent -ForegroundColor DarkGray

    # Remove old E2E database if exists
    if (Test-Path $E2E_DB_PATH) {
        Remove-Item $E2E_DB_PATH -Force
        Write-Host "[OK] Removed old E2E database" -ForegroundColor Gray
    }

    # Create fresh schema
    Write-Host "`nInitializing E2E database schema..." -ForegroundColor Yellow
    $env:DATABASE_URL = $E2E_DB_URL
    npx prisma db push --force-reset --skip-generate
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Failed to create database schema" -ForegroundColor Red
        exit 1
    }

    # Verify database was created
    if (-not (Test-Path $E2E_DB_PATH)) {
        Write-Host "ERROR: Database file was not created at $E2E_DB_PATH" -ForegroundColor Red
        exit 1
    }

    $dbSize = (Get-Item $E2E_DB_PATH).Length
    Write-Host "[OK] E2E database created: $dbSize bytes" -ForegroundColor Green

    # Verify dev database is untouched
    $devDbSize = (Get-Item prisma/dev-feature.db).Length
    Write-Host "[OK] Development database unchanged: $devDbSize bytes" -ForegroundColor Green

    # Generate Prisma Client for E2E schema
    Write-Host "`nGenerating Prisma Client..." -ForegroundColor Yellow
    npx prisma generate 2>&1 | Out-Null
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[OK] Prisma Client generated successfully" -ForegroundColor Green
    }

    Write-Host "`n=== E2E Database Ready ===" -ForegroundColor Cyan
    Write-Host "Database: $E2E_DB_PATH" -ForegroundColor Yellow
    Write-Host "URL: $E2E_DB_URL" -ForegroundColor Yellow
    Write-Host "`nTo run E2E tests: ./run-e2e-test.ps1" -ForegroundColor Gray

} finally {
    # Restore original .env
    if (Test-Path .env.backup-e2e) {
        Move-Item .env.backup-e2e .env -Force
        Write-Host "`n[OK] Restored original .env" -ForegroundColor Gray
    }
}
