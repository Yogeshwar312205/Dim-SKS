# Engineering Analysis Excel Export Feature

## Overview
Added Excel export functionality to the Engineering Analysis phase (Phase 3A). Users can now download AI-detected characteristics with review statuses in two formats: **SKS Format** and **Standard Format**.

## Features

### 1. SKS Format Excel Export
A comprehensive, professionally formatted Excel report with:
- **Header Section**
  - Drawing information (Part Number, Name, Revision)
  - Page number analyzed
  - Analyst name and date
- **Data Columns (12 total)**
  1. Index (#)
  2. Original Dimension Text
  3. Parameter Name (normalized)
  4. Value
  5. Unit
  6. Page Number
  7. View Reference
  8. Confidence (AI confidence %)
  9. **Status (ACCEPT/CORRECT/REJECT/PENDING)**
  10. Reviewed By
  11. Review Comment
  12. AI Explanation

- **Status Color Coding**
  - ✅ **ACCEPT**: Green background
  - ⚠️ **CORRECT**: Orange background
  - ❌ **REJECT**: Red background
  - ⏳ **PENDING**: Gray background

- **Summary Section**
  - Total characteristics
  - Accepted count
  - Corrected count
  - Rejected count
  - Pending count

### 2. Standard Format Excel Export
A simplified table format with:
- Basic header
- 10 essential columns
- Clean, minimalist layout
- No color coding
- Suitable for further data processing

## How to Use

### Step 1: Run Engineering Analysis
1. Navigate to **SKS Workspace** → **Engineering Analysis** tab
2. Select a drawing session
3. Configure page number and extraction mode
4. Click **"Analyze and save run"**
5. Wait for AI to detect characteristics

### Step 2: Review Characteristics (Optional)
1. Review each detected characteristic
2. Choose action:
   - **Accept**: Confirms AI interpretation is correct
   - **Correct**: Modify values (parameter, value, unit, view)
   - **Reject**: Mark as incorrect/irrelevant
3. Add comments if needed

### Step 3: Export to Excel
1. Select the analysis run from "Saved runs" dropdown
2. Click one of the export buttons:
   - **"Export to Excel (SKS Format)"** - Full featured report
   - **"Export to Excel (Standard Format)"** - Simple table
3. File downloads automatically to your downloads folder

## API Endpoint

### Export Engineering Analysis Run
```http
GET /api/sks/workspaces/analysis-runs/:runId/export?format=sks
```

**Parameters:**
- `runId` (path): Analysis run ID
- `format` (query): Export format (`sks` or `standard`)

**Response:**
- Content-Type: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- Excel file download

**Example:**
```bash
curl -X GET \
  "http://localhost:5000/api/sks/workspaces/analysis-runs/abc123/export?format=sks" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  --output engineering_analysis.xlsx
```

## File Naming Convention

**SKS Format:**
```
Engineering_Analysis_SKS_<runId>_<timestamp>.xlsx
```

**Standard Format:**
```
Engineering_Analysis_Standard_<runId>_<timestamp>.xlsx
```

## Use Cases

### Quality Audit Trail
- Export engineering analysis with all review statuses
- Share with stakeholders for approval
- Maintain compliance records

### Data Analysis
- Export to Excel for statistical analysis
- Compare multiple analysis runs
- Track AI accuracy over time

### Training & Documentation
- Document AI interpretation accuracy
- Create training materials
- Show before/after correction examples

### PPAP/FAIR Documentation
- Include engineering analysis in PPAP packages
- Demonstrate systematic characteristic identification
- Provide evidence of human review

## Technical Details

### Backend Implementation
- **Service:** `backend/src/services/engineeringAnalysisExporter.ts`
- **Controller:** `backend/src/controllers/sksEngineeringAnalysisController.ts`
- **Route:** `backend/src/routes/sksWorkspaceRoutes.ts`
- **Library:** ExcelJS 4.4

### Frontend Implementation
- **Component:** `frontend/src/components/Sks/SksEngineeringAnalysisPanel.tsx`
- **Export Function:** `exportToExcel(format: 'sks' | 'standard')`
- **UI:** Download buttons below "Saved runs" section

### Database Queries
Fetches:
- Engineering analysis run metadata
- All candidates with reviews (latest review only)
- Reviewer information
- Drawing and session details

## Excel Format Specifications

### SKS Format
- **Row 1:** Title (merged cells A1:L1)
- **Rows 3-8:** Drawing information
- **Row 10:** Column headers (blue background, white text)
- **Row 11+:** Data rows with alternating borders
- **Last Section:** Summary statistics

### Cell Formatting
- **Fonts:** Arial (default)
- **Header:** Size 16, bold, centered
- **Column headers:** Size 10, bold, white text, blue background
- **Data:** Size 10, wrapped text
- **Borders:** Thin borders on all data cells

### Column Widths (Auto-adjusted)
- Index: 6
- Original Dimension: 20
- Parameter Name: 25
- Value: 12
- Unit: 10
- Page: 8
- View: 15
- Confidence: 12
- Status: 15
- Reviewed By: 20
- Comment: 30
- Explanation: 35

## Security & Access Control

**Permissions:**
- Any authenticated user with access to the SKS workspace can export
- Same authorization as viewing the engineering analysis run
- JWT authentication required

**Data Privacy:**
- Only exports data from the specific analysis run
- Respects workspace access controls
- No sensitive user data included (only names)

## Troubleshooting

### Export Button Not Visible
- Ensure an analysis run is selected
- Check that the run has loaded (not showing "Loading...")

### Download Fails
- Verify JWT token is valid
- Check network connection
- Ensure backend server is running (port 5000)
- Check browser console for errors

### Excel File Empty or Corrupt
- Verify analysis run has candidates
- Check backend logs for errors
- Try re-running the analysis

### Wrong Data in Export
- Ensure correct run is selected in dropdown
- Verify reviews were saved (refresh page)
- Check that you're viewing the latest run

## Future Enhancements

### Planned Features
- [ ] Export multiple runs to single workbook (multi-sheet)
- [ ] PDF export option
- [ ] Custom column selection
- [ ] Export filtered data only (by status)
- [ ] Email export directly
- [ ] Schedule automated exports
- [ ] Add charts and visualizations
- [ ] Multi-language support
- [ ] Template customization

### Integration Opportunities
- Link exported data to Characteristic Mapping phase
- Auto-populate inspection plans from exported data
- Merge with LIR reports
- Integration with external QMS systems

## Examples

### Sample Export Workflow
```
1. Analyze drawing page 1 (Auto mode)
   → 15 characteristics detected

2. Review all candidates
   → 12 ACCEPTED
   → 2 CORRECTED (value adjustments)
   → 1 REJECTED (irrelevant)

3. Export to Excel (SKS Format)
   → File: Engineering_Analysis_SKS_xyz789_1733845200000.xlsx
   → Opens in Excel/Google Sheets
   → Ready for stakeholder review
```

### Integration with Phase 3B
```
1. Export Engineering Analysis (SKS Format)
2. Open Characteristic Mapping page
3. Import characteristics from analysis
4. Link to balloon IDs
5. Continue to Inspection Plan
```

## Support

For issues or questions:
1. Check backend logs: `backend/dist/` or console output
2. Check frontend console (F12 → Console)
3. Verify API endpoint is accessible
4. Review this documentation

## Version History

**v1.0.0** - December 10, 2026
- Initial release
- SKS and Standard format export
- Status color coding
- Summary statistics
- Full review history included

---

**Last Updated:** December 10, 2026  
**Feature Owner:** DIM-SKS Development Team  
**Status:** ✅ Production Ready
