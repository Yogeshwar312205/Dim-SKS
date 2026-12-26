# 📊 PROGRESS ANALYSIS - 17 Dimensions

## ✅ Success! Improvement Trajectory

| Iteration | Detected | Change | Status |
|-----------|----------|--------|--------|
| **Initial** | 19 | - | Baseline |
| **Edge Filter (2%)** | 15 | -4 | Regression |
| **3-Tier Tolerance** | **17** | **+2** | ✅ Improving |

**Direction:** Positive! +2 from regression

## 🔍 Detected Dimensions (9 visible in table)

1. 16 5/8"
2. 12 1/2"
3. 1/8"
4. 15" TYP
5. 2 1/16"
6. 3/4"
7. 1"
8. 8 5/8"
9. 4 3/4"

**Note:** Table shows "17 Dimensions" but only 9 visible (scrollable)

## ❌ Still Missing on Drawing

Looking at visible balloons:
- Balloon #3 (top left) - STILL MISSING
- Balloon #5 (center left)
- Balloon #9 (center)
- Balloon #10 (bottom left)
- Balloon #11 (right)
- Balloon #13 (center right)
- Balloon #14 (center right)
- Balloon #15 (center left)
- Balloon #16 (bottom center)
- Balloon #17 (bottom center)

**Estimated total visible:** ~25-28 balloons
**Detected:** 17
**Still missing:** ~8-11 dimensions

## 🎯 WHY ARE THESE STILL MISSING?

### **Pattern 1: Dense Cluster Deduplication**
Balloons #9, #13, #14, #15, #16, #17 are in dense center area.

**Possible Issue:** Spatial deduplication at `round(norm_x, 3), round(norm_y, 3)` might be too aggressive.

```python
# Current:
coord_key = (round(norm_x, 3), round(norm_y, 3))  # Rounds to 0.001 precision
```

If two dimensions are at:
- x1 = 0.5234, y1 = 0.4567 → rounds to (0.523, 0.457)
- x2 = 0.5238, y2 = 0.4571 → rounds to (0.524, 0.457)

**They might be deduplicated if rounding makes them identical!**

---

### **Pattern 2: Dimensions Without Clear Markers**

Looking at missing balloons, some might be:
- Simple integers without decimals/fractions: "12", "15", "10"
- Short dimensions: "1", "2", "5"

**Issue:** These get **5% tolerance** (Tier 3) instead of 15%, so if they're near boundaries, they get filtered.

---

### **Pattern 3: Small Font Size**

Some dimensions in dense areas might have:
- Very small font size (< 6pt)
- Might not be extracted by PyMuPDF `get_text("words")`

---

### **Pattern 4: Dimensions in Detail Notes Area**

Bottom left "MANUFACTURING NOTES" section might contain dimensions that are being filtered by:
- Title block filter (if y > 0.90)
- Notes text pattern filters

---

## ✅ RECOMMENDED FINAL REFINEMENTS

### **Fix #1: Reduce Deduplication Precision** (High Impact)

```python
# OLD:
coord_key = (round(norm_x, 3), round(norm_y, 3))  # 0.001 precision

# NEW:
coord_key = (round(norm_x, 2), round(norm_y, 2))  # 0.01 precision (10x more permissive)
```

**Impact:** Allows dimensions within 1% of each other to both be detected

**Risk:** Very low - 1% spacing = ~7-10 points on typical drawing (dimensions are rarely that close)

---

### **Fix #2: Expand Engineering Markers to Include Numbers** (Medium Impact)

```python
# ADD to has_engineering_markers:
re.search(r'\d+\.\d+', clean_line)  # Has decimal number (12.5, 3.75)
OR
re.search(r'\d+\s*/\s*\d+', clean_line)  # Has fraction (1/2, 3/4)
OR
len(clean_line) > 2 and any(c.isdigit() for c in clean_line)  # Has number and length > 2
```

**Impact:** Short dimensions like "12", "15", "10" get 15% tolerance

**Risk:** Low - still requires length > 2 or other markers

---

### **Fix #3: Increase Title Block Threshold** (Low Impact)

```python
# OLD:
"y0": 0.90  # Bottom 10%

# NEW:
"y0": 0.92  # Bottom 8% only (allows dims at y=0.90-0.92)
```

**Impact:** Captures dimensions just above manufacturing notes

**Risk:** Very low

---

### **Fix #4: Check if Vector Extraction is Complete** (Diagnostic)

Add logging to see:
1. How many words PyMuPDF extracted
2. How many passed parsing
3. How many were filtered at each stage

This will tell us if dimensions are:
- Not being extracted from PDF (need better extraction)
- Being extracted but filtered (need looser filters)

---

## 📊 EXPECTED RESULTS

| Fix | Dimensions Gained | Risk | Priority |
|-----|------------------|------|----------|
| **#1: Dedup Precision** | +3-5 | Very Low | 🔴 HIGH |
| **#2: Expand Markers** | +2-3 | Low | 🟡 MEDIUM |
| **#3: Title Block** | +1-2 | Very Low | 🟢 LOW |
| **#4: Diagnostics** | 0 (info only) | None | 🔵 INFO |

**Expected total:** 17 → 23-27 dimensions (85-90% coverage)

---

## 🎯 RECOMMENDATION

**Apply Fix #1 first** (deduplication precision) - Biggest bang for buck, lowest risk.

If still missing 5+, then apply Fix #2 and #3.

---

**What would you like to do?**
1. Apply Fix #1 only (safe, targeted)
2. Apply all fixes at once (comprehensive)
3. Add diagnostics first to see what's being filtered
