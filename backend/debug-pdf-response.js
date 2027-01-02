// Debug script to check what PDF service returns
const axios = require('axios');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🔍 Debugging PDF Service Response...\n');
  
  // Get latest analysis run
  const run = await prisma.engineeringAnalysisRun.findFirst({
    orderBy: { createdAt: 'desc' },
    include: { workspace: { include: { inspectionSession: { include: { drawing: true } } } } }
  });
  
  if (!run) {
    console.log('❌ No analysis runs found');
    return;
  }
  
  const drawing = run.workspace.inspectionSession.drawing;
  const filePath = drawing.filePath;
  
  console.log(`📄 Test File: ${filePath}`);
  console.log(`📅 Latest Run: ${run.createdAt}`);
  console.log(`🔧 Extraction Mode: ${run.extractionMode}\n`);
  
  // Parse the aiOutput to see what came from engineering analysis
  const aiOutput = JSON.parse(run.aiOutput);
  
  console.log('📊 Engineering Analysis Output (from database):');
  console.log(`   Items: ${aiOutput.items?.length || 0}\n`);
  
  if (aiOutput.items && aiOutput.items.length > 0) {
    console.log('First 3 items from aiOutput:\n');
    aiOutput.items.slice(0, 3).forEach((item, index) => {
      console.log(`Item #${index + 1}:`);
      console.log(`  dimensionText: ${item.originalDimensionText}`);
      console.log(`  specificationMin: ${item.specificationMin}`);
      console.log(`  specificationMax: ${item.specificationMax}`);
      console.log(`  toleranceType: ${item.toleranceType}`);
      console.log(`  recommendedMeasuringTool: ${item.recommendedMeasuringTool || 'NOT PRESENT'}`);
      console.log(`  nominalValue: ${item.nominalValue}`);
      console.log('');
    });
  }
  
  // Now call PDF service directly to see what it returns
  console.log('\n🧪 Testing PDF Service Direct Call...\n');
  
  try {
    const response = await axios.post('http://localhost:8001/api/pdf/extract-all', {
      filePath,
      pageNumber: 1,
      extractionMode: 'ai',
      forceAI: true
    }, {
      timeout: 180000
    });
    
    if (!response.data.success) {
      console.log('❌ PDF extraction failed');
      return;
    }
    
    const items = response.data.items || [];
    console.log(`✅ PDF Service returned ${items.length} items\n`);
    
    console.log('First 3 items from PDF service:\n');
    items.slice(0, 3).forEach((item, index) => {
      console.log(`Item #${index + 1}:`);
      console.log(`  dimensionText: ${item.dimensionText || item.rawText}`);
      console.log(`  specificationMin: ${item.specificationMin}`);
      console.log(`  specificationMax: ${item.specificationMax}`);
      console.log(`  toleranceType: ${item.toleranceType}`);
      console.log(`  recommendedMeasuringTool: ${item.recommendedMeasuringTool || 'NOT PRESENT'}`);
      console.log(`  nominalValue: ${item.nominalValue}`);
      console.log('');
    });
    
    // Check how many have LIR fields
    const withSpec = items.filter(i => i.specificationMin || i.specificationMax || i.toleranceType);
    const withMMR = items.filter(i => i.recommendedMeasuringTool);
    
    console.log('\n📈 PDF Service Summary:');
    console.log(`   With tolerance values: ${withSpec.length}/${items.length}`);
    console.log(`   With MMR: ${withMMR.length}/${items.length}`);
    
    if (withMMR.length === 0) {
      console.log('\n❌ PDF SERVICE IS NOT RETURNING recommendedMeasuringTool!');
      console.log('   This means:');
      console.log('   1. Gemini is not returning it in the JSON response');
      console.log('   2. OR pdf_extractor.py is not including it in output');
    } else {
      console.log('\n✅ PDF Service IS returning recommendedMeasuringTool!');
      console.log('   The problem must be in backend mapping.');
    }
    
  } catch (error) {
    console.error('❌ Error calling PDF service:');
    console.error(error.message);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
