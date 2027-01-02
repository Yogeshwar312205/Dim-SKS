# Troubleshooting LIR 404/500 Errors

## Problem
Getting these errors when trying to generate LIR reports:
- `404 (Not Found)` on `/api/sks/lir-reports/workspace/...`
- `500 (Internal Server Error)` on `/api/sks/lir-reports/create`

## Root Cause
Backend server is running **old compiled code** that doesn't have the new LIR routes and services.

---

## 🚀 Quick Fix (Recommended)

### Option 1: Automated Script
```powershell
cd d:\Dim-SKS\backend
.\fix-and-restart.ps1
```

This script will:
1. ✅ Stop old Node processes
2. ✅ Generate Prisma client
3. ✅ Push database schema
4. ✅ Build TypeScript
5. ✅ Run diagnostic check
6. ✅ Start backend server

### Option 2: Manual Commands
```powershell
# 1. Navigate to backend
cd d:\Dim-SKS\backend

# 2. Stop old server (Ctrl+C in terminal or)
Get-Process node | Stop-Process -Force

# 3. Rebuild everything
npm run prisma:generate
npx prisma db push
npm run build

# 4. Check if ready
node diagnose-lir.js

# 5. Start server
npm start
```

---

## 🔍 Diagnostic Check

Run this to see what's wrong:
```powershell
cd d:\Dim-SKS\backend
node diagnose-lir.js
```

This will check:
- ✅ Database file exists
- ✅ LIR tables exist
- ✅ Compiled routes exist
- ✅ PDF/Excel services exist
- ✅ Analysis runs available

---

## 🐛 Common Issues & Fixes

### Issue 1: "LayoutInspectionReport table not found"
**Cause:** Database schema not applied

**Fix:**
```powershell
cd d:\Dim-SKS\backend
npm run prisma:generate
npx prisma db push
```

### Issue 2: "lirReportRoutes.js not found"
**Cause:** TypeScript not compiled

**Fix:**
```powershell
cd d:\Dim-SKS\backend
npm run build
```

### Issue 3: "Port 3001 already in use"
**Cause:** Old backend still running

**Fix:**
```powershell
# Find and kill process
Get-Process -Id (Get-NetTCPConnection -LocalPort 3001).OwningProcess | Stop-Process -Force
```

### Issue 4: Still getting 404 after restart
**Cause:** Frontend calling wrong URL

**Check:** Frontend should call `/api/sks/lir-reports/*` not `/api/lir-reports/*`

**Verify routes are registered:**
```powershell
# Check backend console logs when starting
# Should see: "Server listening on port 3001"
```

### Issue 5: 500 error with "user not found"
**Cause:** Authentication middleware issue

**Fix:** Make sure you're logged in:
1. Check browser localStorage for auth token
2. Re-login if needed
3. Check backend console for auth errors

---

## ✅ Verification Steps

After fixing, verify everything works:

### 1. Backend Health Check
```powershell
curl http://localhost:3001/health
# Should return: {"status":"ok",...}
```

### 2. Frontend Test
1. Open http://localhost:3000
2. Login if needed
3. Navigate to SKS workspace
4. Click "Generate LIR Report"
5. Should see metadata form (not 404 error)

### 3. Create Test Report
1. Fill metadata form:
   - Report Number: LIR-2024-001
   - Customer Name: Test Customer
   - Part Number: TEST-001
   - Fill other required fields
2. Click "Create Report"
3. Should see success message (not 500 error)

### 4. Download Reports
1. Click "Download PDF Report"
2. Should download PDF file
3. Click "Download Excel Report"
4. Should download Excel file

---

## 📋 Checklist

Before reporting issues, confirm:

- [ ] Backend built successfully: `npm run build` (exit code 0)
- [ ] Backend server running: Check http://localhost:3001/health
- [ ] No console errors in backend terminal
- [ ] Frontend can reach backend: Check Network tab in DevTools
- [ ] Logged in: Check for auth token in browser
- [ ] Analysis run exists: Run diagnostic script
- [ ] Database has LIR tables: Run diagnostic script

---

## 🆘 Still Not Working?

### Enable Debug Logging

**Backend:** Edit `backend/src/routes/lirReportRoutes.ts`:
```typescript
router.post('/create', authenticateToken, async (req: any, res) => {
  console.log('[LIR DEBUG] Request body:', req.body);
  console.log('[LIR DEBUG] User:', req.user);
  try {
    // ... rest of code
```

**Frontend:** Check browser console for:
- Network errors (red in Network tab)
- API response details
- Auth token issues

### Check Backend Logs

Look for:
```
Server listening on port 3001  ← Good
Database connected             ← Good
Error: Cannot find module...   ← Bad (rebuild needed)
Route not found: /api/sks/...  ← Bad (routes not registered)
```

### Check File Structure

Verify these files exist:
```
backend/
  dist/
    routes/
      lirReportRoutes.js       ← Must exist after npm run build
    services/
      lirPdfGenerator.js       ← Must exist
      lirExcelGenerator.js     ← Must exist
  prisma/
    dev-feature.db            ← Must exist
  src/
    routes/
      lirReportRoutes.ts      ← Source file
```

---

## 🎯 Expected Behavior After Fix

### Backend Console:
```
> dim-ballooning-backend@1.0.0 start
> node dist/server.js

Server listening on port 3001
```

### Frontend Actions:
1. Click "Generate LIR Report" → Dialog opens (not 404)
2. Click "Create Report" → Success message (not 500)
3. Click "Download PDF" → PDF downloads
4. Click "Download Excel" → Excel downloads

### Network Tab:
```
✅ GET  /api/sks/lir-reports/workspace/:id   200 OK
✅ POST /api/sks/lir-reports/create          200 OK  
✅ GET  /api/sks/lir-reports/:id/pdf         200 OK (binary)
✅ GET  /api/sks/lir-reports/:id/excel       200 OK (binary)
```

---

## 💡 Prevention

To avoid this in the future:

### After Code Changes:
```powershell
cd d:\Dim-SKS\backend
npm run build  # Always rebuild after code changes
npm start      # Then restart server
```

### Use Development Mode:
```powershell
npm run dev  # Auto-reloads on file changes
```

---

## 📞 Quick Reference

| Command | Purpose |
|---------|---------|
| `npm run build` | Compile TypeScript to JavaScript |
| `npm start` | Start production server |
| `npm run dev` | Start dev server (auto-reload) |
| `npm run prisma:generate` | Generate Prisma client |
| `npx prisma db push` | Apply schema to database |
| `node diagnose-lir.js` | Run diagnostic check |
| `.\fix-and-restart.ps1` | Automated fix script |

---

**Last Updated:** December 22, 2026  
**Status:** Ready for testing after fix
