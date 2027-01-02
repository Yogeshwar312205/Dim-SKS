/**
 * Test LIR Report Creation
 * Run this to test the create endpoint manually
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testCreateReport() {
  console.log('\n=== Testing LIR Report Creation ===\n');

  try {
    // Find a recent analysis run
    const analysisRun = await prisma.engineeringAnalysisRun.findFirst({
      orderBy: { createdAt: 'desc' },
      include: {
        candidates: {
          where: { isDeleted: false },
          take: 5
        },
        workspace: true
      }
    });

    if (!analysisRun) {
      console.log('❌ No analysis runs found');
      return;
    }

    console.log('✅ Found analysis run:', analysisRun.id);
    console.log('   Workspace ID:', analysisRun.sksWorkspaceId);
    console.log('   Candidates:', analysisRun.candidates.length);

    // Find a user to use as inspector/engineer
    const user = await prisma.user.findFirst();
    if (!user) {
      console.log('❌ No users found');
      return;
    }

    console.log('✅ Found user:', user.name, `(${user.id})`);

    // Create test report data
    const reportData = {
      sksWorkspaceId: analysisRun.sksWorkspaceId,
      analysisRunId: analysisRun.id,
      reportNumber: `LIR-TEST-${Date.now()}`,
      inspectionDate: new Date(),
      customerName: 'Test Customer',
      partDescription: 'Test Part',
      partNumber: 'TEST-001',
      lotBatchNumber: 'LOT-001',
      sksDrawingNumber: 'DWG-001',
      sksDrawingRevision: 'A',
      customerDrawingRevision: '01',
      inspectorId: user.id,
      engineerId: user.id,
      approvalStatus: 'DRAFT',
      metadata: JSON.stringify({
        inspectorName: user.name,
        engineerName: user.name,
        createdBy: user.name,
        createdByEmail: user.email
      })
    };

    console.log('\n📝 Creating report with data:');
    console.log(JSON.stringify(reportData, null, 2));

    // Try to create report
    const report = await prisma.layoutInspectionReport.create({
      data: reportData
    });

    console.log('\n✅ Report created successfully!');
    console.log('   Report ID:', report.id);
    console.log('   Report Number:', report.reportNumber);

    // Try to link characteristics
    console.log('\n📎 Linking characteristics...');
    const characteristicLinks = analysisRun.candidates.map((candidate, index) => ({
      reportId: report.id,
      candidateId: candidate.id,
      serialNumber: index + 1,
      includeInReport: true
    }));

    await prisma.layoutInspectionReportCharacteristic.createMany({
      data: characteristicLinks
    });

    console.log('✅ Linked', characteristicLinks.length, 'characteristics');

    // Verify report
    const createdReport = await prisma.layoutInspectionReport.findUnique({
      where: { id: report.id },
      include: {
        characteristics: {
          include: {
            candidate: {
              select: {
                id: true,
                normalizedParameterName: true,
                observation1: true,
                observation2: true,
                observation3: true,
                observation4: true,
                observation5: true
              }
            }
          }
        }
      }
    });

    console.log('\n✅ Report verified:');
    console.log('   Total characteristics:', createdReport.characteristics.length);
    console.log('   Sample characteristic:', createdReport.characteristics[0]?.candidate.normalizedParameterName);

    console.log('\n🎉 Test passed! LIR creation works.');

  } catch (error) {
    console.error('\n❌ Error during test:', error.message);
    console.error('\nFull error:');
    console.error(error);
  } finally {
    await prisma.$disconnect();
  }
}

testCreateReport();
