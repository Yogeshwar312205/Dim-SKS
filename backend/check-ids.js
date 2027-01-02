/**
 * Check IDs for LIR Report Creation
 * Shows what workspaces, analysis runs, and users exist
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkIds() {
  console.log('\n=== Checking Available IDs ===\n');

  try {
    // Check users
    console.log('👤 USERS:');
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true }
    });
    console.log(`   Found ${users.length} users:`);
    users.forEach(u => {
      console.log(`   - ${u.name} (${u.email}) - ID: ${u.id}`);
    });

    // Check workspaces
    console.log('\n🏢 SKS WORKSPACES:');
    const workspaces = await prisma.sksWorkspace.findMany({
      include: {
        inspectionSession: {
          select: {
            partNumber: true,
            partName: true,
            drawing: {
              select: { name: true }
            }
          }
        }
      }
    });
    console.log(`   Found ${workspaces.length} workspaces:`);
    workspaces.forEach(w => {
      const session = w.inspectionSession;
      console.log(`   - Workspace ID: ${w.id}`);
      console.log(`     Session: ${session?.partNumber || 'N/A'} - ${session?.partName || 'N/A'}`);
      console.log(`     Drawing: ${session?.drawing?.name || 'N/A'}`);
    });

    // Check analysis runs
    console.log('\n📊 ANALYSIS RUNS:');
    const runs = await prisma.engineeringAnalysisRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        workspace: {
          include: {
            inspectionSession: {
              select: { partNumber: true }
            }
          }
        },
        _count: {
          select: { candidates: true }
        }
      }
    });
    console.log(`   Found ${runs.length} recent runs:`);
    runs.forEach(r => {
      console.log(`   - Run ID: ${r.id}`);
      console.log(`     Workspace ID: ${r.sksWorkspaceId}`);
      console.log(`     Part: ${r.workspace.inspectionSession?.partNumber || 'N/A'}`);
      console.log(`     Candidates: ${r._count.candidates}`);
      console.log(`     Created: ${r.createdAt.toISOString()}`);
      console.log('');
    });

    // Check if analysis run has matching workspace
    console.log('🔍 VALIDATION CHECK:');
    for (const run of runs.slice(0, 3)) {
      const workspace = workspaces.find(w => w.id === run.sksWorkspaceId);
      if (workspace) {
        console.log(`   ✅ Run ${run.id.slice(0, 8)}... has valid workspace`);
      } else {
        console.log(`   ❌ Run ${run.id.slice(0, 8)}... has INVALID workspace ID: ${run.sksWorkspaceId}`);
      }
    }

    console.log('\n✅ ID check complete!\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

checkIds();
