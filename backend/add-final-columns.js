/**
 * Script to add final two columns
 * Run with: node add-final-columns.js
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function addFinalColumns() {
  try {
    console.log('Adding final columns...\n');

    // Add annotationX
    try {
      console.log('Adding annotationX...');
      await prisma.$executeRawUnsafe('ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN annotationX REAL');
      console.log('✓ annotationX added\n');
    } catch (error) {
      console.log('⚠ annotationX:', error.message, '\n');
    }

    // Add updatedAt without DEFAULT (we'll set it manually)
    try {
      console.log('Adding updatedAt...');
      await prisma.$executeRawUnsafe('ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN updatedAt DATETIME');
      console.log('✓ updatedAt column added\n');
      
      // Set updatedAt = createdAt for all existing records
      console.log('Setting updatedAt = createdAt for existing records...');
      await prisma.$executeRawUnsafe('UPDATE EngineeringAnalysisCandidate SET updatedAt = createdAt WHERE updatedAt IS NULL');
      console.log('✓ updatedAt values set\n');
    } catch (error) {
      console.log('⚠ updatedAt:', error.message, '\n');
    }

    // Create missing index for annotationX
    try {
      console.log('Creating position index...');
      await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS idx_candidate_position ON EngineeringAnalysisCandidate(analysisRunId, pageNumber, annotationX, annotationY)');
      console.log('✓ Position index created\n');
    } catch (error) {
      console.log('⚠ Index:', error.message, '\n');
    }

    // Final verification
    console.log('\n=== Final Schema Verification ===\n');
    const result = await prisma.$queryRaw`PRAGMA table_info(EngineeringAnalysisCandidate)`;
    
    const requiredColumns = [
      'annotationX', 'annotationY', 'leaderX', 'leaderY', 
      'sourceType', 'featureType', 'metadata', 
      'isDeleted', 'deletedAt', 'deletedById', 'updatedAt'
    ];

    let allPresent = true;
    requiredColumns.forEach(col => {
      const found = result.find(r => r.name === col);
      if (found) {
        console.log(`  ✓ ${col} (${found.type})`);
      } else {
        console.log(`  ✗ ${col} - MISSING!`);
        allPresent = false;
      }
    });

    if (allPresent) {
      console.log('\n✅ All required columns are present!\n');
    } else {
      console.log('\n⚠ Some columns are still missing\n');
    }

  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

addFinalColumns();
