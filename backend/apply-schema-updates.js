/**
 * Script to apply schema updates to add manual annotation support
 * Run with: node apply-schema-updates.js
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function applySchemaUpdates() {
  try {
    console.log('Starting schema updates...\n');

    // Read the SQL file
    const sqlPath = path.join(__dirname, 'add_columns.sql');
    const sql = fs.readFileSync(sqlPath, 'utf-8');

    // Split into individual statements
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--'));

    console.log(`Found ${statements.length} SQL statements to execute\n`);

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      console.log(`Executing statement ${i + 1}/${statements.length}...`);
      
      try {
        await prisma.$executeRawUnsafe(statement);
        console.log('✓ Success\n');
      } catch (error) {
        // Check if error is due to column already existing
        if (error.message.includes('duplicate column') || 
            error.message.includes('already exists')) {
          console.log('⚠ Column already exists, skipping\n');
        } else {
          console.error('✗ Error:', error.message);
          console.error('Statement was:', statement.substring(0, 100) + '...\n');
        }
      }
    }

    console.log('\n=== Schema updates completed ===\n');

    // Create indexes
    console.log('Creating indexes...\n');

    const indexes = [
      {
        name: 'idx_candidate_source_type',
        sql: 'CREATE INDEX IF NOT EXISTS idx_candidate_source_type ON EngineeringAnalysisCandidate(analysisRunId, sourceType)'
      },
      {
        name: 'idx_candidate_position',
        sql: 'CREATE INDEX IF NOT EXISTS idx_candidate_position ON EngineeringAnalysisCandidate(analysisRunId, pageNumber, annotationX, annotationY)'
      },
      {
        name: 'idx_candidate_active',
        sql: 'CREATE INDEX IF NOT EXISTS idx_candidate_active ON EngineeringAnalysisCandidate(analysisRunId, isDeleted, createdAt)'
      }
    ];

    for (const index of indexes) {
      try {
        console.log(`Creating index ${index.name}...`);
        await prisma.$executeRawUnsafe(index.sql);
        console.log('✓ Success\n');
      } catch (error) {
        console.error('✗ Error:', error.message, '\n');
      }
    }

    // Create trigger for updatedAt
    console.log('Creating updatedAt trigger...\n');
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TRIGGER IF NOT EXISTS update_candidate_timestamp 
        AFTER UPDATE ON EngineeringAnalysisCandidate
        FOR EACH ROW
        BEGIN
          UPDATE EngineeringAnalysisCandidate 
          SET updatedAt = CURRENT_TIMESTAMP 
          WHERE id = NEW.id;
        END
      `);
      console.log('✓ Trigger created\n');
    } catch (error) {
      console.error('✗ Error creating trigger:', error.message, '\n');
    }

    // Verify the changes
    console.log('Verifying changes...\n');
    const result = await prisma.$queryRaw`PRAGMA table_info(EngineeringAnalysisCandidate)`;
    console.log('Current columns in EngineeringAnalysisCandidate:');
    result.forEach(col => {
      if (['annotationX', 'annotationY', 'leaderX', 'leaderY', 'sourceType', 
           'featureType', 'metadata', 'isDeleted', 'deletedAt', 'deletedById', 
           'updatedAt'].includes(col.name)) {
        console.log(`  ✓ ${col.name} (${col.type})`);
      }
    });

    console.log('\n=== All updates completed successfully ===\n');

  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

applySchemaUpdates();
