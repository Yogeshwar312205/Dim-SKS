const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function verify() {
  try {
    const result = await prisma.$queryRaw`PRAGMA table_info(EngineeringAnalysisCandidate)`;
    
    console.log('All columns in EngineeringAnalysisCandidate:');
    result.forEach(col => {
      console.log(`  - ${col.name} (${col.type})`);
    });
    
    console.log('\nChecking for new columns:');
    const newCols = ['annotationX', 'annotationY', 'leaderX', 'leaderY', 'sourceType', 'featureType', 'metadata', 'isDeleted', 'deletedAt', 'deletedById', 'updatedAt'];
    newCols.forEach(colName => {
      const found = result.find(r => r.name === colName);
      console.log(`  ${found ? '✓' : '✗'} ${colName}`);
    });
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

verify();
