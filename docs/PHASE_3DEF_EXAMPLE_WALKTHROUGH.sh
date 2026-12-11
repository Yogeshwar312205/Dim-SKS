#!/bin/bash
# Phase 3D/3E/3F Example Walkthrough
# Complete inspection workflow from plan creation to LIR report

set -e

# Configuration
API_BASE="http://localhost:5001/api"
WORKSPACE_ID="your-workspace-id-here"
TOKEN="your-jwt-token-here"

echo "=================================================="
echo "Phase 3D/3E/3F Example Walkthrough"
echo "=================================================="
echo ""

# ===================================================================
# PHASE 3D: INSPECTION PLAN
# ===================================================================

echo "📋 PHASE 3D: Creating Inspection Plan..."
echo ""

# Step 1: Create inspection plan
echo "→ Step 1: Create plan (DRAFT)"
PLAN_RESPONSE=$(curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-plans" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "First Article Inspection Plan",
    "planNumber": "IP-001",
    "revision": "A",
    "status": "DRAFT",
    "description": "Initial FAI for SKS-075-271"
  }')

PLAN_ID=$(echo $PLAN_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo "✓ Plan created: $PLAN_ID"
echo ""

# Step 2: Add plan items
echo "→ Step 2: Add plan items (3 characteristics)"

# Item 1: Diameter measurement
curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-plans/$PLAN_ID/items" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sequence": 1,
    "specification": "25.4",
    "upperTolerance": 0.1,
    "lowerTolerance": 0.1,
    "unit": "mm",
    "inspectionMethod": "CALIPER",
    "sampleSize": 5,
    "acceptanceCriteria": "All samples within ±0.1mm"
  }' > /dev/null
echo "  ✓ Item 1: Diameter Ø25.4 ±0.1mm"

# Item 2: Length measurement
curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-plans/$PLAN_ID/items" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sequence": 2,
    "specification": "100.0",
    "upperTolerance": 0.2,
    "lowerTolerance": 0.2,
    "unit": "mm",
    "inspectionMethod": "CALIPER",
    "sampleSize": 3,
    "acceptanceCriteria": "All samples within ±0.2mm"
  }' > /dev/null
echo "  ✓ Item 2: Length 100.0 ±0.2mm"

# Item 3: Angle measurement
curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-plans/$PLAN_ID/items" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "sequence": 3,
    "specification": "90",
    "upperTolerance": 1,
    "lowerTolerance": 1,
    "unit": "degrees",
    "inspectionMethod": "PROTRACTOR",
    "sampleSize": 1,
    "acceptanceCriteria": "Within ±1 degree"
  }' > /dev/null
echo "  ✓ Item 3: Angle 90° ±1°"
echo ""

# Step 3: Get plan items to store IDs
echo "→ Step 3: Retrieving plan items..."
PLAN_DETAILS=$(curl -s -X GET "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-plans/$PLAN_ID" \
  -H "Authorization: Bearer $TOKEN")

ITEM1_ID=$(echo $PLAN_DETAILS | grep -o '"id":"[^"]*"' | sed -n '2p' | cut -d'"' -f4)
ITEM2_ID=$(echo $PLAN_DETAILS | grep -o '"id":"[^"]*"' | sed -n '3p' | cut -d'"' -f4)
ITEM3_ID=$(echo $PLAN_DETAILS | grep -o '"id":"[^"]*"' | sed -n '4p' | cut -d'"' -f4)
echo "✓ Retrieved 3 plan items"
echo ""

# Step 4: Submit for review
echo "→ Step 4: Submit plan for review"
curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-plans/$PLAN_ID/review" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "submit"
  }' > /dev/null
echo "✓ Plan submitted (IN_REVIEW)"
echo ""

# Step 5: Approve plan
echo "→ Step 5: Approve plan"
curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-plans/$PLAN_ID/review" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "approve",
    "comment": "Specifications verified against drawing. Measurement methods appropriate for tolerance requirements."
  }' > /dev/null
echo "✓ Plan APPROVED ✓"
echo ""

echo "=================================================="
echo "PHASE 3D Complete: Plan $PLAN_ID is ready"
echo "=================================================="
echo ""
sleep 2

# ===================================================================
# PHASE 3E: INSPECTION EXECUTION
# ===================================================================

echo "🔍 PHASE 3E: Recording Inspection Observations..."
echo ""

# Step 6: Start inspection run
echo "→ Step 6: Start inspection run"
RUN_RESPONSE=$(curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-execution" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"planId\": \"$PLAN_ID\",
    \"runNumber\": \"RUN-001\",
    \"inspectorName\": \"John Smith\",
    \"equipmentUsed\": \"Mitutoyo Digital Caliper #12345, Starrett Protractor #789\",
    \"environmentalConditions\": \"Temperature: 20°C, Humidity: 45%, Pressure: 1013 mbar\"
  }")

RUN_ID=$(echo $RUN_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo "✓ Run started: $RUN_ID"
echo ""

# Step 7: Record observations
echo "→ Step 7: Recording observations..."
echo ""

# Item 1 - Diameter (5 samples)
echo "  📐 Item 1: Diameter measurements"
for i in {1..5}; do
  # Simulate realistic measurements with slight variation
  VALUES=("25.42" "25.38" "25.45" "25.40" "25.43")
  VALUE=${VALUES[$((i-1))]}
  
  OBS_RESPONSE=$(curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-execution/$RUN_ID/observations" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"planItemId\": \"$ITEM1_ID\",
      \"sampleIndex\": $i,
      \"actualValue\": \"$VALUE\",
      \"notes\": \"Sample $i measured at feature center\"
    }")
  
  STATUS=$(echo $OBS_RESPONSE | grep -o '"evaluationStatus":"[^"]*"' | cut -d'"' -f4)
  echo "    Sample $i: $VALUE mm → $STATUS"
done
echo ""

# Item 2 - Length (3 samples)
echo "  📏 Item 2: Length measurements"
for i in {1..3}; do
  VALUES=("100.15" "99.98" "100.05")
  VALUE=${VALUES[$((i-1))]}
  
  OBS_RESPONSE=$(curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-execution/$RUN_ID/observations" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"planItemId\": \"$ITEM2_ID\",
      \"sampleIndex\": $i,
      \"actualValue\": \"$VALUE\",
      \"notes\": \"Sample $i measured end-to-end\"
    }")
  
  STATUS=$(echo $OBS_RESPONSE | grep -o '"evaluationStatus":"[^"]*"' | cut -d'"' -f4)
  echo "    Sample $i: $VALUE mm → $STATUS"
done
echo ""

# Item 3 - Angle (1 sample)
echo "  📐 Item 3: Angle measurement"
OBS_RESPONSE=$(curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-execution/$RUN_ID/observations" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"planItemId\": \"$ITEM3_ID\",
    \"sampleIndex\": 1,
    \"actualValue\": \"89.5\",
    \"notes\": \"Measured with digital protractor\"
  }")

STATUS=$(echo $OBS_RESPONSE | grep -o '"evaluationStatus":"[^"]*"' | cut -d'"' -f4)
echo "    Sample 1: 89.5° → $STATUS"
echo ""

# Step 8: Submit run
echo "→ Step 8: Submit inspection run"
curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-execution/$RUN_ID/submit" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "completionNotes": "All 9 measurements completed. All samples within tolerance."
  }' > /dev/null
echo "✓ Run SUBMITTED ✓"
echo ""

echo "=================================================="
echo "PHASE 3E Complete: Run $RUN_ID submitted"
echo "=================================================="
echo ""
sleep 2

# ===================================================================
# PHASE 3F: SKS LIR REPORT
# ===================================================================

echo "📄 PHASE 3F: Generating SKS LIR Report..."
echo ""

# Step 9: Create LIR report
echo "→ Step 9: Create LIR report"
REPORT_RESPONSE=$(curl -s -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/lir-reports" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"planId\": \"$PLAN_ID\",
    \"executionRunId\": \"$RUN_ID\",
    \"reportNumber\": \"LIR-001\"
  }")

REPORT_ID=$(echo $REPORT_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
REPORT_STATUS=$(echo $REPORT_RESPONSE | grep -o '"status":"[^"]*"' | cut -d'"' -f4)
echo "✓ Report created: $REPORT_ID"
echo "  Status: $REPORT_STATUS"
echo ""

# Display validation metadata
echo "→ Step 10: Validation summary"
METADATA=$(echo $REPORT_RESPONSE | grep -o '"metadata":{[^}]*}')
echo "$METADATA" | sed 's/,/\n  /g' | sed 's/{/  /g' | sed 's/}//g'
echo ""

# Attempt download (will fail if template not configured)
echo "→ Step 11: Attempt report download"
DOWNLOAD_RESPONSE=$(curl -s -X GET "$API_BASE/sks/workspaces/$WORKSPACE_ID/lir-reports/$REPORT_ID/download" \
  -H "Authorization: Bearer $TOKEN" \
  -w "\nHTTP_STATUS:%{http_code}")

HTTP_STATUS=$(echo "$DOWNLOAD_RESPONSE" | grep "HTTP_STATUS" | cut -d':' -f2)

if [ "$HTTP_STATUS" = "409" ]; then
  echo "⚠️  Download blocked: Official SKS LIR template not configured"
  echo "    Status: PENDING_TEMPLATE"
  echo "    Infrastructure ready, waiting for template file"
else
  echo "✓ Report downloaded successfully"
fi
echo ""

echo "=================================================="
echo "PHASE 3F Complete: Report $REPORT_ID generated"
echo "=================================================="
echo ""

# ===================================================================
# SUMMARY
# ===================================================================

echo ""
echo "🎉 WORKFLOW COMPLETE!"
echo "=================================================="
echo "Summary:"
echo "  ✓ Inspection Plan: $PLAN_ID (APPROVED)"
echo "  ✓ Execution Run:   $RUN_ID (SUBMITTED)"
echo "  ✓ LIR Report:      $REPORT_ID ($REPORT_STATUS)"
echo ""
echo "Next Steps:"
echo "  1. View plan in UI: /sks?sessionId=... → Step 3"
echo "  2. View run in UI:  /sks?sessionId=... → Step 4"
echo "  3. View report UI:  /sks?sessionId=... → Step 5"
echo "  4. Configure template to enable report download"
echo ""
echo "=================================================="
echo ""

# Optional: Display IDs for future reference
cat > phase3def_ids.txt <<EOF
# Phase 3D/3E/3F Generated IDs
# Save this for future API testing

WORKSPACE_ID=$WORKSPACE_ID
PLAN_ID=$PLAN_ID
PLAN_ITEM_1_ID=$ITEM1_ID
PLAN_ITEM_2_ID=$ITEM2_ID
PLAN_ITEM_3_ID=$ITEM3_ID
RUN_ID=$RUN_ID
REPORT_ID=$REPORT_ID

# To correct an observation:
# curl -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-execution/$RUN_ID/observations/{obs-id}/correct" \\
#   -H "Authorization: Bearer $TOKEN" \\
#   -H "Content-Type: application/json" \\
#   -d '{"correctedValue": "25.40", "correctionReason": "..."}'

# To create new plan revision:
# curl -X POST "$API_BASE/sks/workspaces/$WORKSPACE_ID/inspection-plans" \\
#   -H "Authorization: Bearer $TOKEN" \\
#   -H "Content-Type: application/json" \\
#   -d '{"title": "...","planNumber": "IP-001","revision": "B","supersededById": "$PLAN_ID"}'
EOF

echo "✓ IDs saved to: phase3def_ids.txt"
echo ""
