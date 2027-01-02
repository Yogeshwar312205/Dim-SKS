# Quick Fix and Restart Script for LIR System
# This script will fix common issues and restart the backend

Write-Host "`n=== LIR System Quick Fix ===" -ForegroundColor Cyan
Write-Host ""

# Step 1: Stop any running backend servers
Write-Host "1. Stopping existing Node processes..." -ForegroundColor Yellow
Get-Process node -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Write-Host "   Done!" -ForegroundColor Green

# Step 2: Generate Prisma client
Write-Host "`n2. Generating Prisma client..." -ForegroundColor Yellow
npm run prisma:generate
if ($LASTEXITCODE -ne 0) {
    Write-Host "   Error generating Prisma client!" -ForegroundColor Red
    exit 1
}
Write-Host "   Done!" -ForegroundColor Green

# Step 3: Push database schema
Write-Host "`n3. Pushing database schema..." -ForegroundColor Yellow
npx prisma db push --skip-generate
if ($LASTEXITCODE -ne 0) {
    Write-Host "   Warning: Schema push had issues, but continuing..." -ForegroundColor Yellow
}
Write-Host "   Done!" -ForegroundColor Green

# Step 4: Build TypeScript
Write-Host "`n4. Building TypeScript..." -ForegroundColor Yellow
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "   Error building TypeScript!" -ForegroundColor Red
    exit 1
}
Write-Host "   Done!" -ForegroundColor Green

# Step 5: Run diagnostic
Write-Host "`n5. Running diagnostic check..." -ForegroundColor Yellow
node diagnose-lir.js

# Step 6: Ask to start server
Write-Host "`n=== Ready to Start ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Backend is ready! Choose startup mode:" -ForegroundColor Green
Write-Host "  1. Production mode (npm start)"
Write-Host "  2. Development mode with auto-reload (npm run dev)"
Write-Host "  3. Exit (start manually later)"
Write-Host ""

$choice = Read-Host "Enter choice (1-3)"

switch ($choice) {
    "1" {
        Write-Host "`nStarting in production mode..." -ForegroundColor Green
        npm start
    }
    "2" {
        Write-Host "`nStarting in development mode..." -ForegroundColor Green
        npm run dev
    }
    "3" {
        Write-Host "`nTo start manually, run: npm start" -ForegroundColor Yellow
        Write-Host "Or for development: npm run dev" -ForegroundColor Yellow
    }
    default {
        Write-Host "`nInvalid choice. To start manually, run: npm start" -ForegroundColor Yellow
    }
}
