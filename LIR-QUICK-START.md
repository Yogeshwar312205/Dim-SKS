# LIR Report Generation - Quick Start Guide

## 🚀 Start Using LIR Reports in 3 Steps

### Step 1: Restart Backend (1 minute)

```powershell
cd d:\Dim-SKS\backend
npm start
```

Wait for:
```
🚀 Manufacturing Inspection API Server running on port 5001
```

### Step 2: Open Frontend

Your frontend should already be running. If not:
```powershell
cd d:\Dim-SKS\frontend
npm run dev
```

Open: http://localhost:3000

### Step 3: Generate Your First Report

1. **Navigate** to any SKS workspace with engineering analysis
2. **Click** "Generate LIR Report" button (blue button in Engineering Analysis panel)
3. **Fill** the metadata form:
   - Report Number: `LIR-2024-001` (auto-filled)
   - Inspection Date: Today's date (auto-filled)
   - Customer Name: Enter any name
   - Part Number: Enter any number
   - Part Description: Enter description
   - Lot/Batch Number: Enter batch
   - SKS Drawing Number: Enter drawing
   - SKS Drawing Revision: Enter revision
   - Inspector Name: Your name
   - Engineer Name: Engineer's name
4. **Click** "Generate PDF" or "Generate Excel"
5. **Done!** Report downloads immediately

---

## 📥 What You'll Get

### PDF Report (SKS Format)
- Professional layout matching SKS standards
- Header with company name and report title
- Metadata section (12 fields)
- Characteristics table with:
  - Serial numbers
  - Parameter names
  - Spec Min/Max values
  - MMR (measuring equipment)
  - 5 observations per characteristic
  - OK/NOT_OK evaluation
- Footer with signatures

**Filename:** `LIR_LIR-2024-001_<timestamp>.pdf`

### Excel Report (3 Sheets)
- **Summary Sheet:** Report info + statistics
- **Details Sheet:** Full characteristics table
- **Raw Data Sheet:** Individual observations with validation

**Filename:** `LIR_LIR-2024-001_<timestamp>.xlsx`

---

## ✅ Key Features

### No Database Validation
✅ Enter **any values** you want  
✅ No foreign key errors  
✅ No workspace/user validation  
✅ Works immediately without setup

### Direct Generation
✅ One-step process (no create → download)  
✅ Reports generate in < 5 seconds  
✅ No intermediate database records

### Flexible Input
✅ Pre-fills from workspace when available  
✅ Manual entry for all fields  
✅ Works even if workspace data is missing

---

## 🎯 Common Use Cases

### Draft Reports
Generate test reports with dummy data without affecting production database.

### Quick Export
Export analysis results immediately for sharing with customers or team.

### Offline Reports
Generate reports from any analysis run without database constraints.

### Testing
Test report layout and formatting with different data before production.

---

## 🔧 Troubleshooting

### Can't find "Generate LIR Report" button?
**Location:** Engineering Analysis panel → Below characteristics list  
**Look for:** Blue button with FileText icon

### Button is disabled?
**Reason:** No analysis run selected or no characteristics  
**Fix:** Run engineering analysis first, then try again

### Form fields are empty?
**Reason:** Pre-fill failed (workspace data missing)  
**Fix:** Manually enter values - all fields work without pre-fill

### PDF/Excel won't download?
**Check:**
1. Backend is running on port 5001
2. Browser isn't blocking downloads
3. Analysis run has characteristics
4. You're logged in (check for auth token)

### Backend errors in console?
**Common issue:** "Analysis run not found"  
**Fix:** Use the analysis run ID from an existing workspace

---

## 📞 Quick Reference

| Action | Command/URL |
|--------|-------------|
| Start Backend | `cd backend && npm start` |
| Start Frontend | `cd frontend && npm run dev` |
| Frontend URL | http://localhost:3000 |
| Backend URL | http://localhost:5001 |
| PDF Endpoint | POST `/api/sks/lir-direct/generate-pdf` |
| Excel Endpoint | POST `/api/sks/lir-direct/generate-excel` |

---

## 💡 Pro Tips

### Tip 1: Save Form Templates
Once you fill the form, the browser may remember values for next time.

### Tip 2: Report Numbering
Reports auto-generate numbers like `LIR-2024-001`, but you can change to any format.

### Tip 3: Batch Generation
Fill form once, click both "Generate PDF" and "Generate Excel" to get both formats.

### Tip 4: Date Format
Inspection Date uses your local format. Pick from calendar for consistency.

### Tip 5: Required Fields
All fields marked with * are required, but system is lenient - you can use placeholders if needed.

---

## 🎉 You're Ready!

That's it! The LIR system is now fully operational and ready to generate professional inspection reports.

**Need Help?** Check:
- `LIR-DIRECT-GENERATION-COMPLETE.md` - Technical details
- `TROUBLESHOOTING-LIR-404-500.md` - Common issues
- `LIR-SYSTEM-COMPLETE.md` - Full project documentation

**Questions?** All endpoints work without database validation, so you can experiment freely!

---

**Last Updated:** December 22, 2026  
**Status:** ✅ Ready to Use
