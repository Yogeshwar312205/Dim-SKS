# How to Enter Observations and Generate LIR Reports

## 📝 Complete Workflow

### Step 1: Enter Observations (In Engineering Analysis Panel)

1. **Navigate** to your SKS workspace with engineering analysis
2. **Scroll down** to the Engineering Analysis panel
3. **For each characteristic**, you'll see:
   - Specification section (blue background) showing:
     - Spec Min, Spec Max
     - Nominal value
     - Tolerance type (±, +, -, etc.)
   - MMR dropdown to select measuring equipment
   - 5 observation input fields (Obs 1, Obs 2, Obs 3, Obs 4, Obs 5)

4. **Enter measurements:**
   ```
   Example for "Diameter 70.00 ±0.60":
   - Select MMR: "Micrometer"
   - Obs 1: 70.00
   - Obs 2: 70.10
   - Obs 3: 70.05
   - Obs 4: 70.15
   - Obs 5: 70.08
   ```

5. **System auto-evaluates:**
   - ✅ **OK** - All 5 observations within spec (69.40 to 70.60)
   - ❌ **NOT_OK** - Any observation outside spec
   - 🟡 **PARTIAL** - Some observations entered (not all 5)
   - ⚪ **PENDING** - No observations yet

6. **Observations auto-save** when you click outside the field (onBlur)

### Step 2: Generate LIR Report

1. **After entering observations** for all characteristics, click **"Generate LIR Report"** button
2. **Review the Observation Status** in the dialog:
   ```
   Observation Entry Status:
   - Total Characteristics: 21
   - With Observations: 21 ✅
   - With MMR: 21 ✅
   - Fully Completed: 21 ✅
   ```

3. **Fill report metadata:**
   - Report Number (auto-generated)
   - Inspection Date
   - Customer Name
   - Part Number and Description
   - Lot/Batch Number
   - Drawing Numbers and Revisions
   - Inspector and Engineer Names

4. **Click "Generate PDF"** or **"Generate Excel"**

5. **Report downloads** with all your observations!

---

## 🎯 Important Notes

### Where Are Observations Entered?

**NOT in the report dialog!**  
Observations are entered in the **Engineering Analysis Panel** (the main workspace view).

The report dialog only shows:
- Metadata fields (customer, part info, etc.)
- Observation status summary
- Download buttons

### Why Are Observation Columns Empty?

If your report shows empty observation columns, it means:

1. ❌ **Observations weren't entered** before generating the report
2. ❌ **Observations weren't saved** (check for save errors in console)
3. ❌ **Wrong analysis run** was used

**Solution:**
1. Go back to Engineering Analysis Panel
2. Enter observations for each characteristic
3. Wait for auto-save (or check for save confirmation)
4. Generate report again

### What Gets Included in Report?

The report includes **ONLY the data saved in the database**:

✅ From database (entered in Engineering Analysis Panel):
- Spec Min, Spec Max
- Nominal Value
- Tolerance Type
- MMR (measuring equipment)
- Observation 1-5 (actual measurements)
- Evaluation Status (OK/NOT_OK)
- Engineer Approval Status

✅ From form (entered in report dialog):
- Report Number
- Inspection Date
- Customer Name
- Part Number, Description
- Lot/Batch Number
- Drawing Numbers
- Inspector/Engineer Names

---

## 🔍 Visual Guide

### Engineering Analysis Panel Layout

```
┌─────────────────────────────────────────────────┐
│ Characteristic #1: Diameter                      │
├─────────────────────────────────────────────────┤
│ 📊 LIR SPECIFICATION (Blue Background)          │
│   Spec Min: 69.40    Spec Max: 70.60           │
│   Nominal: 70.00     Tolerance: ±               │
│   Original: "70.00 ±0.60"                       │
├─────────────────────────────────────────────────┤
│ 📏 MMR: [Dropdown: Micrometer ▼]               │
├─────────────────────────────────────────────────┤
│ ✏️  OBSERVATIONS (Actual Measurements)   [OK]   │
│   Obs 1: [70.00]  Obs 2: [70.10]  Obs 3: [70.05]│
│   Obs 4: [70.15]  Obs 5: [70.08]               │
└─────────────────────────────────────────────────┘

... (repeat for each characteristic)

┌─────────────────────────────────────────────────┐
│ [Generate LIR Report] ← Click when done         │
└─────────────────────────────────────────────────┘
```

### Report Dialog Layout

```
┌─────────────────────────────────────────────────┐
│ Generate Layout Inspection Report (LIR)         │
├─────────────────────────────────────────────────┤
│ 📝 Before Generating Report:                    │
│   1. Enter 5 observations for each characteristic│
│   2. Select MMR for each characteristic         │
│   3. Fill in this form                          │
│   4. Click Generate                             │
├─────────────────────────────────────────────────┤
│ Observation Entry Status:                       │
│   Total: 21    With Obs: 21 ✅                  │
│   With MMR: 21 ✅    Completed: 21 ✅           │
├─────────────────────────────────────────────────┤
│ Report Number: [LIR-2024-001]                   │
│ Customer Name: [ABC Manufacturing]              │
│ ... (other metadata fields)                     │
├─────────────────────────────────────────────────┤
│ [Cancel] [Generate PDF] [Generate Excel]        │
└─────────────────────────────────────────────────┘
```

---

## ⚠️ Common Mistakes

### Mistake 1: Generating Report Without Observations
**Symptom:** Report has empty observation columns  
**Fix:** Enter observations first in Engineering Analysis Panel

### Mistake 2: Not Selecting MMR
**Symptom:** MMR column is empty in report  
**Fix:** Select measuring equipment from dropdown for each characteristic

### Mistake 3: Entering Partial Observations
**Symptom:** Report shows "PARTIAL" status  
**Fix:** Enter all 5 observations for each characteristic

### Mistake 4: Not Waiting for Auto-Save
**Symptom:** Observations don't appear in report  
**Fix:** Wait 1-2 seconds after entering each observation for auto-save

---

## ✅ Verification Checklist

Before generating report, verify:

- [ ] All characteristics have 5 observations entered
- [ ] All characteristics have MMR selected
- [ ] Evaluation status shows "OK" or "NOT_OK" (not "PENDING")
- [ ] Observations are saved (no error messages in console)
- [ ] Report dialog shows "Fully Completed: X" matches total characteristics

**If all checked, your report will have complete data!**

---

## 🎓 Example Workflow

### Complete Example: 3 Characteristics

**Characteristic 1: Diameter 70.00 ±0.60**
1. Select MMR: "Micrometer"
2. Enter observations: 70.00, 70.10, 70.05, 70.15, 70.08
3. Status: OK ✅ (all within 69.40-70.60)

**Characteristic 2: Length 5.00 +0.30**
1. Select MMR: "Vernier Caliper"
2. Enter observations: 5.10, 5.20, 5.15, 5.18, 5.22
3. Status: OK ✅ (all within 5.00-5.30)

**Characteristic 3: Hole Diameter ∅7.00 -0.36**
1. Select MMR: "Pin Gauge"
2. Enter observations: 6.70, 6.75, 6.68, 6.72, 6.71
3. Status: OK ✅ (all within 6.64-7.00)

**Generate Report:**
1. Click "Generate LIR Report"
2. See: "Fully Completed: 3/3 ✅"
3. Fill metadata form
4. Click "Generate PDF"
5. Open PDF → All observations and MMR values present!

---

## 📞 Quick Reference

| What | Where | How |
|------|-------|-----|
| Enter Observations | Engineering Analysis Panel | Type in Obs 1-5 fields |
| Select MMR | Engineering Analysis Panel | Choose from dropdown |
| Check Status | Engineering Analysis Panel | Look for OK/NOT_OK badge |
| View Summary | Report Dialog | "Observation Entry Status" box |
| Generate Report | Report Dialog | Click "Generate PDF/Excel" |

---

**Last Updated:** December 22, 2026  
**Status:** Ready to use with observation entry
