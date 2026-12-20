# Engineering Analysis Excel Export - Testing & Troubleshooting Guide

## Quick Test Steps

### 1. Start the Services
```powershell
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend  
cd frontend
npm run dev
```

### 2. Test in Browser
1. Open http://localhost:5173
2. Login (admin@example.com / admin123)
3. Navigate to: **SKS Workspace**
4. Start or select an existing session
5. Click on **Engineering Analysis** tab
6. Run analysis (or select existing run)
7. Click **"Export to Excel (SKS Format)"**
8. Check your Downloads folder for `.xlsx` file

## Troubleshooting

### Issue 1: File Not Downloading

**Symptoms:**
- Button click but no download
- No error message shown

**Solutions:**

#### Check Browser Console (F12)
```javascript
// Look for errors like:
- "Network error"
- "Failed to fetch"
- "Blob error"
```

#### Check Network Tab
1. Press F12 → Network tab
2. Click export button
3. Look for the export request
4. Check:
   - Status code (should be 200)
   - Response type (should be blob)
   - Response headers (Content-Type should be Excel MIME type)

#### Verify Backend is Running
```powershell
# Check if backend is accessible
curl http://localhost:5000/health

# Should return: {"status":"ok"}
```

### Issue 2: File Downloaded But Won't Open

**Symptoms:**
- File downloads successfully
- Excel shows error when opening
- File appears corrupt

**Solutions:**

#### Check File Size
```powershell
# File should be > 10 KB for typical exports
Get-Item "Downloads\Engineering_Analysis_*.xlsx" | Select-Object Length, Name
```

If file is 0 bytes or very small (< 1KB), backend error occurred.

#### Check Backend Logs
Look in backend console for errors like:
```
Error: Engineering analysis run <id> not found
Error writing Excel file
Permission denied
```

#### Try Standard Format
Sometimes SKS format has issues. Try:
1. Click **"Export to Excel (Standard Format)"** instead
2. If this works, SKS format generation has a bug

#### Check File Type
```powershell
# File should have .xlsx extension
Get-ChildItem "Downloads\Engineering_Analysis_*.xlsx"
```

If extension is wrong (.txt, .bin, etc.), frontend MIME type issue.

### Issue 3: Permission/Authorization Errors

**Symptoms:**
- 401 Unauthorized error
- 403 Forbidden error
- 404 Not Found error

**Solutions:**

#### Check JWT Token
```javascript
// In browser console:
localStorage.getItem('token')
// Should return a JWT string
```

#### Re-login
1. Logout
2. Login again
3. Try export again

#### Check Run Access
- Verify you have access to the SKS workspace
- Verify the analysis run belongs to your session

### Issue 4: Axios/API Configuration Issues

**Symptoms:**
- "baseURL" errors
- CORS errors
- Timeout errors

**Solutions:**

#### Check API Configuration
```typescript
// frontend/src/services/api.ts should have:
baseURL: '/api'  // or 'http://localhost:5000/api'
timeout: 300000  // 5 minutes
```

#### Check Backend Port
```powershell
# Backend should be on port 5000
netstat -ano | findstr :5000
```

#### Check CORS Settings
Backend `app.ts` should have:
```typescript
app.use(cors());
```

### Issue 5: ExcelJS Generation Errors

**Symptoms:**
- Backend crashes when exporting
- Error in backend logs: "Cannot read property..."
- Blank cells in Excel

**Solutions:**

#### Check Analysis Run Has Data
```powershell
# Use Prisma Studio or database tool
npx prisma studio

# Navigate to EngineeringAnalysisRun table
# Verify candidates exist
```

#### Check for Null Values
Backend might crash if unexpected null values. Check logs for:
```
TypeError: Cannot read property 'name' of null
TypeError: Cannot read property 'reviews' of undefined
```

#### Verify ExcelJS Installation
```powershell
cd backend
npm list exceljs
# Should show: exceljs@4.4.0
```

## Manual Testing Checklist

### ✅ Pre-Export
- [ ] Backend running on port 5000
- [ ] Frontend running on port 5173
- [ ] User logged in
- [ ] SKS session selected
- [ ] Engineering Analysis tab open
- [ ] Analysis run completed and selected

### ✅ During Export
- [ ] Export button enabled (not grayed out)
- [ ] Loading state shows (button text changes)
- [ ] No error message appears
- [ ] Network request shows in F12 Network tab
- [ ] Response status is 200 OK

### ✅ Post-Export
- [ ] File downloads to Downloads folder
- [ ] File has .xlsx extension
- [ ] File size > 10 KB
- [ ] File opens in Excel without errors
- [ ] Data is visible and correct
- [ ] Status colors show correctly (SKS format)

## Expected File Content

### SKS Format Should Have:
1. **Header Row:** "SKS ENGINEERING ANALYSIS REPORT" (blue)
2. **Info Section:** Part #, Drawing, Revision, Page, Analyst, Date
3. **Column Headers:** 12 columns with blue background
4. **Data Rows:** One per characteristic
5. **Status Colors:** Green/Orange/Red/Gray based on review
6. **Summary Section:** Total counts at bottom

### Standard Format Should Have:
1. **Title:** "Engineering Analysis Export"
2. **Column Headers:** 10 columns
3. **Data Rows:** Plain table, no colors
4. **No Summary:** Just data

## Common Errors & Fixes

### Error: "Engineering-analysis run was not found"
**Fix:** Verify runId is correct. Check selectedRunId state.

### Error: "Cannot access SKS workspace"
**Fix:** User doesn't have permission. Use ADMIN or ENGINEER role.

### Error: "Failed to download file"
**Fix:** Check backend file system permissions for `reports/` folder.

### Error: "responseType 'blob' not supported"
**Fix:** Update axios version: `npm install axios@latest`

### Error: "ENOENT: no such file or directory"
**Fix:** Create reports folder: `mkdir backend/reports`

## Debug Mode

### Enable Detailed Logging

**Backend:**
```typescript
// In exportEngineeringAnalysisRun function, add:
console.log('Export request:', { runId: req.params.runId, format });
console.log('File path:', filePath);
console.log('File exists:', fs.existsSync(filePath));
```

**Frontend:**
```typescript
// In exportToExcel function, add:
console.log('Exporting run:', selectedRunId);
console.log('Response:', response);
console.log('Blob size:', response.data.size);
console.log('Headers:', response.headers);
```

## Testing Different Scenarios

### Test 1: Empty Run (No Candidates)
Expected: Excel with headers but no data rows

### Test 2: Unreviewed Run (All PENDING)
Expected: All status cells show PENDING (gray)

### Test 3: Fully Reviewed Run
Expected: Mix of ACCEPT/CORRECT/REJECT with colors

### Test 4: Large Run (100+ Candidates)
Expected: File > 50 KB, all data present

### Test 5: Multiple Exports
Expected: Each gets unique timestamp in filename

## Browser-Specific Issues

### Chrome
- Usually works best
- Check: Settings → Downloads → Ask where to save (disable for auto-download)

### Firefox
- May block automatic downloads
- Check: Settings → Files and Applications → Downloads

### Edge
- Same as Chrome (Chromium-based)

### Safari
- May have blob URL issues
- Try different download approach if needed

## Alternative Test Method (Direct API)

If frontend not working, test backend directly:

```powershell
# 1. Get JWT token
$token = "YOUR_JWT_TOKEN_HERE"

# 2. Export via curl
curl -X GET `
  "http://localhost:5000/api/sks/workspaces/analysis-runs/YOUR_RUN_ID/export?format=sks" `
  -H "Authorization: Bearer $token" `
  --output test_export.xlsx

# 3. Try to open test_export.xlsx
```

If this works, issue is in frontend. If this fails, issue is in backend.

## Success Indicators

✅ **Backend:**
- No errors in console
- File created in `backend/reports/` folder
- File size reasonable (> 10 KB)
- Response status 200

✅ **Frontend:**
- Download starts immediately
- File appears in Downloads folder
- Excel opens without errors
- All data visible and formatted correctly

✅ **Excel File:**
- Opens in Microsoft Excel / Google Sheets / LibreOffice
- Headers are bold and colored (SKS format)
- Data is in correct columns
- Status colors match decisions (SKS format)
- Summary section shows correct counts (SKS format)

## Need More Help?

1. Check backend console for errors
2. Check browser console (F12) for errors
3. Check Network tab (F12) for failed requests
4. Verify file exists in `backend/reports/` folder
5. Try exporting different run
6. Try Standard format instead of SKS format
7. Restart both backend and frontend
8. Clear browser cache and try again

---

**Last Updated:** December 10, 2026  
**Version:** 1.0.1 (Fixed blob handling and headers)
