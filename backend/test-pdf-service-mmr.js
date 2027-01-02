// Test if PDF service returns LIR fields including MMR
const axios = require('axios');
const fs = require('fs');
const path = require('path');

async function testPdfService() {
  console.log('🧪 Testing PDF Service MMR Feature...\n');
  
  // Find a PDF file to test with
  const uploadsDir = path.join(__dirname, '..', 'backend', 'uploads');
  
  if (!fs.existsSync(uploadsDir)) {
    console.log('❌ Uploads directory not found');
    return;
  }
  
  const files = fs.readdirSync(uploadsDir).filter(f => f.endsWith('.pdf'));
  
  if (files.length === 0) {
    console.log('❌ No PDF files found in uploads directory');
    return;
  }
  
  const testFile = path.join(uploadsDir, files[0]);
  console.log(`📄 Test PDF: ${files[0]}\n`);
  
  try {
    // Call PDF service extract-all endpoint
    const response = await axios.post('http://localhost:8000/api/pdf/extract-all', {
      filePath: testFile,
      pageNumber: 1,
      extractionMode: 'auto'
    }, {
      timeout: 120000
    });
    
    if (!response.data.success) {
      console.log('❌ PDF extraction failed');
      console.log(response.data);
      return;
    }
    
    const items = response.data.items || [];
    console.log(`✅ Extracted ${items.length} dimensions\n`);
    
    // Check first 5 items for LIR fields
    console.log('📊 Checking first 5 dimensions for LIR fields:\n');
    
    let withMMR = 0;
    let withoutMMR = 0;
    let withTolerance = 0;
    let withoutTolerance = 0;
    
    items.slice(0, 5).forEach((item, index) => {
      console.log(`Dimension #${index + 1}:`);
      console.log(`  Text: ${item.dimensionText || item.rawText}`);
      console.log(`  Spec Min: ${item.specificationMin}`);
      console.log(`  Spec Max: ${item.specificationMax}`);
      console.log(`  Tolerance Type: ${item.toleranceType}`);
      console.log(`  Recommended MMR: ${item.recommendedMeasuringTool || 'NOT PRESENT'}`);
      console.log('');
      
      if (item.recommendedMeasuringTool) withMMR++;
      else withoutMMR++;
      
      if (item.specificationMin || item.specificationMax || item.toleranceType) withTolerance++;
      else withoutTolerance++;
    });
    
    console.log('\n📈 Summary:');
    console.log(`   Tolerance Values: ${withTolerance} with / ${withoutTolerance} without`);
    console.log(`   MMR Field: ${withMMR} with / ${withoutMMR} without`);
    
    if (withMMR === 0) {
      console.log('\n❌ MMR field is NOT being returned by PDF service!');
      console.log('   Possible causes:');
      console.log('   1. PDF service code changes not loaded (restart needed)');
      console.log('   2. Gemini not returning recommendedMeasuringTool');
      console.log('   3. engineering_intelligence.py not preserving the field');
    } else if (withMMR < 5) {
      console.log('\n⚠️  MMR field is only present for SOME dimensions');
      console.log('   This may be normal if some dimensions lack tolerance info');
    } else {
      console.log('\n✅ MMR field is being returned by PDF service!');
    }
    
  } catch (error) {
    console.error('❌ Error calling PDF service:');
    console.error(error.message);
    if (error.response) {
      console.error('Response:', error.response.data);
    }
  }
}

testPdfService();
