// Quick test to check if mmr field has data
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🔍 Checking MMR field in database...\n');
  
  // Get the most recent analysis run
  const latestRun = await prisma.engineeringAnalysisRun.findFirst({
    orderBy: { createdAt: 'desc' },
    include: {
      candidates: {
        where: { isDeleted: false },
        orderBy: { candidateIndex: 'asc' },
        take: 5
      }
    }
  });
  
  if (!latestRun) {
    console.log('❌ No analysis runs found in database');
    console.log('   Please run a new analysis first!');
    return;
  }
  
  console.log(`✅ Latest Analysis Run: ${latestRun.id}`);
  console.log(`   Created: ${latestRun.createdAt}`);
  console.log(`   Page: ${latestRun.pageNumber}`);
  console.log(`   Extraction Mode: ${latestRun.extractionMode}`);
  console.log(`   Candidates: ${latestRun.candidates.length}\n`);
  
  console.log('📊 Checking first 5 candidates:\n');
  
  latestRun.candidates.forEach((candidate, index) => {
    console.log(`Candidate #${index + 1}:`);
    console.log(`  Dimension Text: ${candidate.originalDimensionText}`);
    console.log(`  Spec Min: ${candidate.specificationMin}`);
    console.log(`  Spec Max: ${candidate.specificationMax}`);
    console.log(`  Tolerance Type: ${candidate.toleranceType}`);
    console.log(`  MMR: ${candidate.mmr}`); // THIS IS THE KEY FIELD!
    console.log(`  Nominal: ${candidate.nominalValue}`);
    console.log('');
  });
  
  // Count how many have MMR populated
  const withMMR = latestRun.candidates.filter(c => c.mmr !== null && c.mmr !== '');
  const withoutMMR = latestRun.candidates.filter(c => c.mmr === null || c.mmr === '');
  
  console.log('\n📈 Summary:');
  console.log(`   ✅ With MMR: ${withMMR.length}`);
  console.log(`   ❌ Without MMR: ${withoutMMR.length}`);
  
  if (withoutMMR.length > 0) {
    console.log('\n⚠️  MMR field is NULL for some/all candidates!');
    console.log('   Possible causes:');
    console.log('   1. This is an OLD analysis run (before MMR feature)');
    console.log('   2. PDF service not restarted after code changes');
    console.log('   3. Gemini didn\'t return recommendedMeasuringTool');
    console.log('\n   Solution: Run a NEW analysis after restarting PDF service!');
  } else {
    console.log('\n✅ All candidates have MMR populated!');
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
