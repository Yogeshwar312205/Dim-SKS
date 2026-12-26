# ⚠️ REGRESSION DETECTED - Analysis & Fix

## 📊 Current Status

**Previous:** 19 dimensions  
**After edge filter fix:** 15 dimensions  
**Result:** -4 dimensions (regression!)

## 🔍 What Happened?

Looking at the new screenshot, the detected 15 dimensions are:
1. 16 5/8"
2. 12 1/2"
3. 15"
4. 3/4"
5. 1"
6. 8 5/8"
7. 2 1/16"
8. 4 3/4"
9. 1" TYP

**Visible balloons on drawing but NOT in table:**
- Balloon #3 (top right) - STILL MISSING
- Balloon #4 (left edge)
- Balloon #5 (left edge)
- Balloon #6 (center left)
- Balloon #7 (center)
- Balloon #8 (center)
- Balloon #9 (center)
- Balloon #10 (right)
- Balloon #11 (center)
- Balloon #12 (center)
- Balloon #13 (center bottom)
- Balloon #14 (right)
- Balloon #15 (bottom left)

**Total visible:** ~25-30 balloons
**Detected:** 15
**Missing:** ~10-15

## 🚨 ROOT CAUSE: Edge Filter Too Strict + Lost Previous Gains

### **Problem 1: Edge filter at 2% is catching legitimate dimensions**

Looking at balloon positions on drawing:
- Balloon #4, #5 (left edge) - likely at x = 0.03-0.08 (filtered!)
- Balloon #10 (right edge) - likely at x = 0.90-0.95 (filtered!)
- Balloon #3 (top right) - likely at y = 0.03-0.07 (filtered!)

**Why regression happened:**
When we reduced edge filter from 5% → 2%, we also need to:
1. Reduce the CORNER filter to match (we did 8% → 3%, but should be 2%)
2. Ensure dimensions with engineering symbols BYPASS edge filters
3. Increase boundary tolerance even more

### **Problem 2: Boundary tolerance still too low**

Current: `boundary_tolerance = 0.08 or 0.05`
Need: `0.10 or 0.08` (need more tolerance to capture dimensions near frame)

### **Problem 3: Drawing boundary fallback margins at 5%**

Current fallback: `x0: 0.05, y0: 0.05, x1: 0.95`
If boundary detection is using fallback, dimensions at 5-8% are OUTSIDE the boundary

## ✅ COMPREHENSIVE FIX NEEDED

We need to combine:
1. ✅ Edge filters at 2% (already done)
2. ✅ Corner filters at 2% (need to update)
3. ✅ Boundary tolerance at 10% (need to increase)
4. ✅ Boundary fallback at 3% (need to reduce)
5. ✅ Smart detection: dimensions with decimals/fractions BYPASS edge filters

This is essentially a **selective whitelist** but ONLY for:
- Fractions (1/2", 5/8", etc.)
- Decimals (12.5, 3.75, etc.)
- Engineering symbols (Ø, R, ±, TYP)

**NOT a blanket whitelist** - still filters grid labels.
