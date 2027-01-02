const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function addMissingColumns() {
  try {
    console.log('Adding missing LIR columns...\n');

    const columns = [
      { name: 'serialNumber', type: 'INTEGER' },
      { name: 'mmr', type: 'TEXT' },
      { name: 'observation1', type: 'REAL' },
      { name: 'evaluationStatus', type: 'TEXT', default: "'PENDING'" },
      { name: 'originalAIExtraction', type: 'TEXT' }
    ];

    for (const col of columns) {
      try {
        const sql = `ALTER TABLE EngineeringAnalysisCandidate ADD COLUMN ${col.name} ${col.type}${col.default ? ` DEFAULT ${col.default}` : ''}`;
        console.log(`Adding ${col.name}...`);
        await prisma.$executeRawUnsafe(sql);
        console.log(`✓ ${col.name} added\n`);
      } catch (error) {
        console.log(`⚠ ${col.name}:`, error.message, '\n');
      }
    }

    // Create indexes
    try {
      console.log('Creating indexes...');
      await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS idx_candidate_engineer_approval ON EngineeringAnalysisCandidate(engineerApprovalStatus)');
      await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS idx_candidate_evaluation ON EngineeringAnalysisCandidate(evaluationStatus)');
      console.log('✓ Indexes created\n');
    } catch (error) {
      console.log('⚠ Indexes:', error.message, '\n');
    }

    // Create new tables
    console.log('Creating LayoutInspectionReport table...');
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS LayoutInspectionReport (
          id TEXT PRIMARY KEY,
          sksWorkspaceId TEXT NOT NULL,
          analysisRunId TEXT,
          reportNumber TEXT NOT NULL UNIQUE,
          inspectionDate DATETIME NOT NULL,
          customerName TEXT,
          partDescription TEXT,
          partNumber TEXT,
          lotBatchNumber TEXT,
          sksDrawingNumber TEXT,
          sksDrawingRevision TEXT,
          customerDrawingRevision TEXT,
          inspectorId TEXT NOT NULL,
          engineerId TEXT,
          approvalStatus TEXT DEFAULT 'DRAFT',
          approvedAt DATETIME,
          approvalComment TEXT,
          pdfFilePath TEXT,
          excelFilePath TEXT,
          metadata TEXT,
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (sksWorkspaceId) REFERENCES SksWorkspace(id) ON DELETE CASCADE,
          FOREIGN KEY (analysisRunId) REFERENCES EngineeringAnalysisRun(id) ON DELETE SET NULL,
          FOREIGN KEY (inspectorId) REFERENCES User(id) ON DELETE RESTRICT,
          FOREIGN KEY (engineerId) REFERENCES User(id) ON DELETE SET NULL
        )
      `);
      console.log('✓ LayoutInspectionReport table created\n');
    } catch (error) {
      console.log('⚠ Table:', error.message, '\n');
    }

    console.log('Creating LayoutInspectionReportCharacteristic table...');
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS LayoutInspectionReportCharacteristic (
          id TEXT PRIMARY KEY,
          reportId TEXT NOT NULL,
          candidateId TEXT NOT NULL,
          serialNumber INTEGER NOT NULL,
          includeInReport INTEGER DEFAULT 1,
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (reportId) REFERENCES LayoutInspectionReport(id) ON DELETE CASCADE,
          FOREIGN KEY (candidateId) REFERENCES EngineeringAnalysisCandidate(id) ON DELETE RESTRICT,
          UNIQUE(reportId, candidateId)
        )
      `);
      console.log('✓ LayoutInspectionReportCharacteristic table created\n');
    } catch (error) {
      console.log('⚠ Table:', error.message, '\n');
    }

    // Final verification
    console.log('Final verification...\n');
    const result = await prisma.$queryRaw`PRAGMA table_info(EngineeringAnalysisCandidate)`;
    
    const requiredCols = ['serialNumber', 'mmr', 'observation1', 'evaluationStatus', 'originalAIExtraction'];
    let allPresent = true;
    
    requiredCols.forEach(col => {
      const found = result.find(r => r.name === col);
      if (found) {
        console.log(`  ✓ ${col}`);
      } else {
        console.log(`  ✗ ${col} - MISSING!`);
        allPresent = false;
      }
    });

    if (allPresent) {
      console.log('\n✅ All required columns are present!\n');
    }

  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

addMissingColumns();
