# Backend Restart Instructions for LIR System

## Issue
Getting 404 and 500 errors when trying to generate LIR reports.

## Root Causes
1. Backend server not restarted after new code compilation
2. Database schema changes not applied
3. New routes not loaded

## Fix Steps

### Step 1: Stop Current Backend Server
```powershell
# Press Ctrl+C in the terminal running the backend
# Or find and kill the Node process
Get-Process node | Stop-Process
```

### Step 2: Rebuild Backend
```powershell
cd d:\Dim-SKS\backend
npm run build
```

### Step 3: Check Database Schema
```powershell
# Verify LIR tables exist
cd d:\Dim-SKS\backend
node -e "const { PrismaClient } = require('@prisma/client'); const prisma = new PrismaClient(); prisma.layoutInspectionReport.findMany().then(r => console.log('LIR table exists:', r.length >= 0)).catch(e => console.error('LIR table missing:', e.message));"
```

### Step 4: Apply Schema if Needed
```powershell
cd d:\Dim-SKS\backend
npm run prisma:generate
npx prisma db push
```

### Step 5: Start Backend Server
```powershell
cd d:\Dim-SKS\backend
npm start
# Or for development with auto-reload:
npm run dev
```

### Step 6: Verify Routes
Open browser or use curl:
```powershell
# Health check
curl http://localhost:3001/health

# Check auth (should get 401)
curl http://localhost:3001/api/sks/lir-reports/workspace/test-id
```

## Quick One-Liner Fix
```powershell
cd d:\Dim-SKS\backend; npm run build; npm start
```

## Verification Checklist
- [ ] Backend builds without errors (`npm run build`)
- [ ] No TypeScript compilation errors
- [ ] Server starts on port 3001
- [ ] Health endpoint responds: http://localhost:3001/health
- [ ] Console shows "Server listening on port 3001"
- [ ] No errors in backend console logs

## Common Issues

### Issue: Port 3001 already in use
**Fix:**
```powershell
# Find process using port 3001
Get-Process -Id (Get-NetTCPConnection -LocalPort 3001).OwningProcess
# Kill it
Stop-Process -Id <PID>
```

### Issue: Prisma schema out of sync
**Fix:**
```powershell
cd d:\Dim-SKS\backend
npx prisma generate
npx prisma db push
```

### Issue: Database locked
**Fix:**
```powershell
# Close all connections to dev-feature.db
# Restart backend
```

## Testing After Restart

### Test 1: Create LIR Report
1. Open frontend: http://localhost:3000
2. Navigate to SKS workspace
3. Click "Generate LIR Report"
4. Fill metadata form
5. Click "Create Report"
6. Should see success message

### Test 2: Download PDF
1. After creating report
2. Click "Download PDF Report"
3. Should download PDF file

### Test 3: Download Excel
1. After creating report
2. Click "Download Excel Report"
3. Should download Excel file

## Expected Console Output
```
> dim-ballooning-backend@1.0.0 start
> node dist/server.js

Server listening on port 3001
Database connected
```

## If Still Having Issues

### Enable Debug Logging
Edit `backend/src/routes/lirReportRoutes.ts`:
```typescript
router.post('/create', authenticateToken, async (req: any, res) => {
  console.log('[LIR] Create report request:', req.body); // ADD THIS
  try {
    // ... existing code
```

### Check Backend Logs
Look for:
- Route registration messages
- Database query errors
- Authentication failures
- Missing field errors

### Check Frontend Console
Look for:
- 404 errors → Route not registered or wrong URL
- 500 errors → Server-side error (check backend logs)
- 401 errors → Authentication issue
- 400 errors → Missing required fields

## Contact
If issues persist, check:
1. Backend console for errors
2. Frontend console for network errors
3. Database file exists: `backend/prisma/dev-feature.db`
4. Routes file exists: `backend/dist/routes/lirReportRoutes.js`
