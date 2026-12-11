# Running E2E Tests - Quick Start Guide

## Prerequisites
- Node.js v22+ installed
- Backend dependencies installed (`npm install`)
- Prisma CLI available

## Quick Start (Recommended)

### Option 1: Automated Script
```powershell
cd backend
./setup-e2e-db.ps1    # Initialize E2E database (one-time)
./run-e2e-test.ps1    # Run complete test suite
```

### Option 2: Manual Execution
```powershell
cd backend

# Step 1: Setup E2E database
./setup-e2e-db.ps1

# Step 2: Run tests manually
Copy-Item .env .env.backup -Force
@"
DATABASE_URL="file:./e2e-test.db"
PORT=5001
JWT_SECRET="dim_sks_super_secret_jwt_key_2026"
JWT_EXPIRES_IN="7d"
"@ | Out-File -FilePath .env -Encoding UTF8 -Force

$env:DATABASE_URL='file:./e2e-test.db'
node test-e2e-workflow.js

Move-Item .env.backup .env -Force
```

## What Gets Tested

### Phase 3D: Inspection Plan
- ✅ Create inspection plan
- ✅ Add plan items (multiple samples)
- ✅ Submit for review
- ✅ Approve plan
- ✅ Role-based access control

### Phase 3E: Inspection Execution
- ✅ Start inspection run
- ✅ Record observations (PASS/FAIL/UNRESOLVED)
- ✅ Automatic evaluation based on tolerances
- ✅ Correct failed observations
- ✅ Submit run

### Phase 3F: SKS LIR Report
- ✅ Create LIR report
- ✅ Verify PENDING_TEMPLATE status
- ✅ Store validation metadata

### Additional Tests
- ✅ Role-based permissions (INSPECTOR/ENGINEER/ADMIN)
- ✅ Workspace isolation
- ✅ Approved plan immutability

## Expected Output

```
═══════════════════════════════════════════════════════════
  SKS INSPECTION SYSTEM - E2E WORKFLOW VERIFICATION
═══════════════════════════════════════════════════════════
📋 SETUP: Creating test users and data...
✅ SETUP COMPLETE
✅ PHASE 3D TESTS PASSED
✅ PHASE 3E TESTS PASSED
✅ PHASE 3F TESTS PASSED
✅ ROLE PERMISSION TESTS PASSED
✅ PLAN IMMUTABILITY VERIFIED
✅ VERIFICATION COMPLETE - ALL TESTS PASSED
```

**Exit Code**: 0 (Success)

## Test Database

- **Location**: `backend/prisma/e2e-test.db`
- **Size**: ~380 KB
- **Purpose**: Isolated test environment
- **Safety**: Development database (`dev-feature.db`) is never modified

## Troubleshooting

### Database Already Exists Error
```powershell
# Clean up and start fresh
Remove-Item prisma/e2e-test.db* -Force
./setup-e2e-db.ps1
./run-e2e-test.ps1
```

### Prisma Client Not Generated
```powershell
npx prisma generate
```

### Environment Variable Issues
The scripts automatically manage `.env` files. Your original `.env` is backed up and restored automatically.

## Verifying Test Data

After running tests, you can inspect the test database:

```powershell
# Set DATABASE_URL to test database
$env:DATABASE_URL='file:./e2e-test.db'

# Open Prisma Studio
npx prisma studio
```

Then browse:
- Users (4 test users)
- Inspection Plans (2 plans: 1 APPROVED, 1 DRAFT)
- Inspection Runs (1 run with 5 observations)
- LIR Reports (1 report with PENDING_TEMPLATE status)

## Safety Guarantees

✅ **Development database is NEVER modified**
- Tests run on isolated `e2e-test.db`
- Original `.env` is backed up and restored
- Database sizes verified before and after

✅ **Clean test environment every run**
- Database reset before each test execution
- Fresh schema applied
- No leftover test data contamination

## CI/CD Integration

```yaml
# Example GitHub Actions workflow
- name: Run E2E Tests
  run: |
    cd backend
    ./setup-e2e-db.ps1
    ./run-e2e-test.ps1
  shell: pwsh
```

## Test Duration

- **Setup**: ~2 seconds
- **Execution**: ~2 seconds
- **Total**: ~4 seconds

## Questions?

See `E2E-TEST-VERIFICATION-REPORT.md` for detailed test results and evidence.
