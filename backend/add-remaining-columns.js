/**
 * Script to add remaining missing columns
 * Run with: node add-remaining-columns.js
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function addRemainingColumns() {
  try {
    console.log('Adding remaining missing columns...\n');

    // Read the SQL file
    const sqlPath = path.join(__dirname, 'add_missing_columns.sql');
    const sql = fs.readFileSync(sqlPath, 'utf-8');

    // Split into individual statements
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--'));

    // Execute each statement
    for (const statement of statements) {
      try {
        console.log(`Executing: ${statement.substring(0, 60)}...`);
        await prisma.$executeRawUnsafe(statement);
        console.log('✓ Success\n');
      } catch (error) {
        if (error.message.includes('duplicate column')) {
          console.log('⚠ Column already exists\n');
        } else {
          console.error('✗ Error:', error.message, '\n');
        }
      }
    }

    // Create indexes
    console.log('Creating indexes...\n');

    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_candidate_source_type ON EngineeringAnalysisCandidate(analysisRunId, sourceType)',
      'CREATE INDEX IF NOT EXISTS idx_candidate_position ON EngineeringAnalysisCandidate(analysisRunId, pageNumber, annotationX, annotationY)',
      'CREATE INDEX IF NOT EXISTS idx_candidate_active ON EngineeringAnalysisCandidate(analysisRunId, isDeleted, createdAt)'
    ];

    for (const indexSql of indexes) {
      try {
        console.log(`Creating index...`);
        await prisma.$executeRawUnsafe(indexSql);
        console.log('✓ Success\n');
      } catch (error) {
        console.error('✗ Error:', error.message, '\n');
      }
    }

    // Verify
    console.log('\nVerifying final schema...\n');
    const result = await prisma.$queryRaw`PRAGMA table_info(EngineeringAnalysisCandidate)`;
    
    const requiredColumns = [
      'annotationX', 'annotationY', 'leaderX', 'leaderY', 
      'sourceType', 'featureType', 'metadata', 
      'isDeleted', 'deletedAt', 'deletedById', 'updatedAt'
    ];

    console.log('Required columns:');
    requiredColumns.forEach(col => {
      const found = result.find(r => r.name === col);
      if (found) {
        console.log(`  ✓ ${col} (${found.type})`);
      } else {
        console.log(`  ✗ ${col} - MISSING!`);
      }
    });

    console.log('\n=== Done ===\n');

  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

addRemainingColumns();
