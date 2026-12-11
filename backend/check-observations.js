const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkObservations() {
  try {
    console.log('Checking observations in database...\n');
    
    // Get all runs
    const runs = await prisma.inspectionExecutionRun.findMany({
      include: {
        _count: {
          select: { observations: true }
        },
        observations: {
          select: {
            id: true,
            actualValue: true,
            evaluationStatus: true,
            sampleIndex: true,
            planItemId: true
          }
        }
      },
      orderBy: { startedAt: 'desc' },
      take: 5
    });

    console.log(`Found ${runs.length} recent runs:\n`);

    for (const run of runs) {
      console.log(`Run: ${run.runNumber}`);
      console.log(`  Status: ${run.status}`);
      console.log(`  Count: ${run._count.observations} observations`);
      console.log(`  Actual observations in DB: ${run.observations.length}`);
      
      if (run.observations.length > 0) {
        console.log(`  Details:`);
        run.observations.forEach((obs, idx) => {
          console.log(`    ${idx + 1}. Sample ${obs.sampleIndex}: ${obs.actualValue} (${obs.evaluationStatus})`);
        });
      }
      console.log('');
    }

    console.log('Done!');
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkObservations();
