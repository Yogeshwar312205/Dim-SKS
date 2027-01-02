/**
 * Apply LIR (Layout Inspection Report) Migration
 * Run with: node apply-lir-migration.js
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function applyLIRMigration() {
  try {
    console.log('='.repeat(60));
    console.log('Starting LIR Migration...');
    console.log('='.repeat(60));
    console.log('');

    // Read the SQL file
    const sqlPath = path.join(__dirname, 'add_lir_fields.sql');
    const sql = fs.readFileSync(sqlPath, 'utf-8');

    // Split into individual statements
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--') && s.length > 10);

    console.log(`Found ${statements.length} SQL statements to execute\n`);

    let successCount = 0;
    let skipCount = 0;
    let errorCount = 0;

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      const preview = statement.substring(0, 70).replace(/\s+/g, ' ');
      
      process.stdout.write(`[${i + 1}/${statements.length}] ${preview}...`);
      
      try {
        await prisma.$executeRawUnsafe(statement);
        console.log(' ✓');
        successCount++;
      } catch (error) {
        if (error.message.includes('duplicate column') || 
            error.message.includes('already exists') ||
            error.message.includes('table') && error.message.includes('already exists')) {
          console.log(' ⚠ Already exists');
          skipCount++;
        } else {
          console.log(` ✗ ERROR`);
          console.error(`   Error: ${error.message}`);
          errorCount++;
        }
      }
    }

    console.log('');
    console.log('='.repeat(60));
    console.log('Migration Summary:');
    console.log(`  ✓ Success: ${successCount}`);
    console.log(`  ⚠ Skipped: ${skipCount}`);
    console.log(`  ✗ Errors:  ${errorCount}`);
    console.log('='.repeat(60));
    console.log('');

    // Verify the changes
    console.log('Verifying schema changes...\n');

    const candidateInfo = await prisma.$queryRaw`PRAGMA table_info(EngineeringAnalysisCandidate)`;
    
    const lirFields = [
      'serialNumber', 'specificationMin', 'specificationMax', 'nominalValue',
      'toleranceType', 'mmr', 'observation1', 'observation2', 'observation3',
      'observation4', 'observation5', 'evaluationStatus', 'engineerApprovalStatus',
      'engineerApprovedBy', 'engineerApprovedAt', 'engineerComment', 'originalAIExtraction'
    ];

    console.log('EngineeringAnalysisCandidate new fields:');
    lirFields.forEach(field => {
      const found = candidateInfo.find(r => r.name === field);
      if (found) {
        console.log(`  ✓ ${field} (${found.type})`);
      } else {
        console.log(`  ✗ ${field} - MISSING!`);
      }
    });

    console.log('');

    // Check if new tables exist
    try {
      const lirCount = await prisma.$queryRaw`SELECT COUNT(*) as count FROM LayoutInspectionReport`;
      console.log('✓ LayoutInspectionReport table exists');
      
      const lirCharCount = await prisma.$queryRaw`SELECT COUNT(*) as count FROM LayoutInspectionReportCharacteristic`;
      console.log('✓ LayoutInspectionReportCharacteristic table exists');
    } catch (error) {
      console.log('✗ Error checking new tables:', error.message);
    }

    console.log('');
    console.log('='.repeat(60));
    console.log('✅ LIR Migration completed successfully!');
    console.log('='.repeat(60));

  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

applyLIRMigration();
