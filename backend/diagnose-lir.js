/**
 * LIR System Diagnostic Script
 * Run this to check if backend is ready for LIR reports
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function diagnose() {
  console.log('\n=== LIR System Diagnostic ===\n');
  
  let allChecksPass = true;

  // Check 1: Database file exists
  console.log('1. Checking database file...');
  const dbPath = path.join(__dirname, 'prisma', 'dev-feature.db');
  if (fs.existsSync(dbPath)) {
    console.log('   ✅ Database file exists:', dbPath);
  } else {
    console.log('   ❌ Database file NOT found:', dbPath);
    allChecksPass = false;
  }

  // Check 2: LayoutInspectionReport table exists
  console.log('\n2. Checking LayoutInspectionReport table...');
  try {
    const reports = await prisma.layoutInspectionReport.findMany({ take: 1 });
    console.log('   ✅ LayoutInspectionReport table exists');
    console.log('   📊 Current report count:', await prisma.layoutInspectionReport.count());
  } catch (error) {
    console.log('   ❌ LayoutInspectionReport table ERROR:', error.message);
    console.log('   💡 Run: npm run prisma:generate && npx prisma db push');
    allChecksPass = false;
  }

  // Check 3: LayoutInspectionReportCharacteristic table exists
  console.log('\n3. Checking LayoutInspectionReportCharacteristic table...');
  try {
    const chars = await prisma.layoutInspectionReportCharacteristic.findMany({ take: 1 });
    console.log('   ✅ LayoutInspectionReportCharacteristic table exists');
    console.log('   📊 Current link count:', await prisma.layoutInspectionReportCharacteristic.count());
  } catch (error) {
    console.log('   ❌ LayoutInspectionReportCharacteristic table ERROR:', error.message);
    allChecksPass = false;
  }

  // Check 4: EngineeringAnalysisCandidate has LIR fields
  console.log('\n4. Checking EngineeringAnalysisCandidate LIR fields...');
  try {
    const candidate = await prisma.engineeringAnalysisCandidate.findFirst({
      select: {
        id: true,
        specificationMin: true,
        specificationMax: true,
        observation1: true,
        observation2: true,
        observation3: true,
        observation4: true,
        observation5: true,
        mmr: true,
        evaluationStatus: true,
        engineerApprovalStatus: true
      }
    });
    console.log('   ✅ LIR fields accessible on EngineeringAnalysisCandidate');
    if (candidate) {
      console.log('   📊 Sample candidate has observations:', 
        [candidate.observation1, candidate.observation2, candidate.observation3, 
         candidate.observation4, candidate.observation5].some(o => o !== null));
    }
  } catch (error) {
    console.log('   ❌ LIR fields ERROR:', error.message);
    console.log('   💡 Run: node add-missing-lir-columns.js');
    allChecksPass = false;
  }

  // Check 5: Compiled routes file exists
  console.log('\n5. Checking compiled routes...');
  const routesPath = path.join(__dirname, 'dist', 'routes', 'lirReportRoutes.js');
  if (fs.existsSync(routesPath)) {
    console.log('   ✅ Compiled lirReportRoutes.js exists');
  } else {
    console.log('   ❌ Compiled routes NOT found:', routesPath);
    console.log('   💡 Run: npm run build');
    allChecksPass = false;
  }

  // Check 6: PDF generator service exists
  console.log('\n6. Checking PDF generator service...');
  const pdfServicePath = path.join(__dirname, 'dist', 'services', 'lirPdfGenerator.js');
  if (fs.existsSync(pdfServicePath)) {
    console.log('   ✅ Compiled lirPdfGenerator.js exists');
  } else {
    console.log('   ❌ PDF generator NOT found:', pdfServicePath);
    console.log('   💡 Run: npm run build');
    allChecksPass = false;
  }

  // Check 7: Excel generator service exists
  console.log('\n7. Checking Excel generator service...');
  const excelServicePath = path.join(__dirname, 'dist', 'services', 'lirExcelGenerator.js');
  if (fs.existsSync(excelServicePath)) {
    console.log('   ✅ Compiled lirExcelGenerator.js exists');
  } else {
    console.log('   ❌ Excel generator NOT found:', excelServicePath);
    console.log('   💡 Run: npm run build');
    allChecksPass = false;
  }

  // Check 8: Sample analysis run exists
  console.log('\n8. Checking for analysis runs...');
  try {
    const runCount = await prisma.engineeringAnalysisRun.count();
    console.log('   📊 Total analysis runs:', runCount);
    
    if (runCount > 0) {
      const recentRun = await prisma.engineeringAnalysisRun.findFirst({
        orderBy: { createdAt: 'desc' },
        include: {
          candidates: {
            where: { isDeleted: false },
            take: 5
          }
        }
      });
      console.log('   ✅ Most recent run ID:', recentRun?.id);
      console.log('   📊 Candidates in run:', recentRun?.candidates.length || 0);
    } else {
      console.log('   ⚠️  No analysis runs found (you need to run engineering analysis first)');
    }
  } catch (error) {
    console.log('   ❌ Error checking analysis runs:', error.message);
  }

  // Summary
  console.log('\n=== Diagnostic Summary ===\n');
  if (allChecksPass) {
    console.log('✅ All checks passed! LIR system is ready.');
    console.log('📝 Next steps:');
    console.log('   1. Restart backend: npm start');
    console.log('   2. Open frontend and navigate to SKS workspace');
    console.log('   3. Click "Generate LIR Report"');
  } else {
    console.log('❌ Some checks failed. Follow the 💡 suggestions above.');
    console.log('📝 Quick fix command:');
    console.log('   npm run prisma:generate && npx prisma db push && npm run build');
  }
  console.log('\n');

  await prisma.$disconnect();
}

diagnose().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
