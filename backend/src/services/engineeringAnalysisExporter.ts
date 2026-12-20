import ExcelJS from 'exceljs';
import { PrismaClient } from '@prisma/client';
import path from 'path';
import fs from 'fs';

const prisma = new PrismaClient();

interface ExportOptions {
  runId: string;
  format?: 'sks' | 'standard';
}

interface EngineeringCandidate {
  id: string;
  candidateIndex: number;
  originalDimensionText: string;
  normalizedParameterName: string;
  value: string;
  unit: string;
  pageNumber: number;
  viewReference: string | null;
  confidence: number;
  explanation: string | null;
  reviews: Array<{
    decision: string;
    comment: string | null;
    correction: string | null;
    reviewedAt: Date;
    reviewer: {
      name: string | null;
    };
  }>;
}

/**
 * Export Engineering Analysis data to Excel
 */
export async function exportEngineeringAnalysisToExcel(
  options: ExportOptions
): Promise<string> {
  const { runId, format = 'sks' } = options;

  // Fetch the analysis run with all candidates and reviews
  const run = await prisma.engineeringAnalysisRun.findUnique({
    where: { id: runId },
    include: {
      workspace: {
        include: {
          inspectionSession: {
            select: {
              name: true,
              partNumber: true,
              partName: true,
              revision: true,
              drawing: {
                select: {
                  name: true,
                  revision: true
                }
              }
            }
          }
        }
      },
      initiatedBy: {
        select: { name: true }
      },
      candidates: {
        orderBy: { candidateIndex: 'asc' },
        include: {
          reviews: {
            orderBy: { sequence: 'desc' },
            include: {
              reviewer: {
                select: { name: true }
              }
            }
          }
        }
      }
    }
  });

  if (!run) {
    throw new Error(`Engineering analysis run ${runId} not found`);
  }

  const workbook = new ExcelJS.Workbook();
  
  if (format === 'sks') {
    return await createSKSFormatExcel(workbook, run);
  } else {
    return await createStandardFormatExcel(workbook, run);
  }
}

/**
 * Create SKS format Excel (specialized format)
 */
async function createSKSFormatExcel(workbook: ExcelJS.Workbook, run: any): Promise<string> {
  const worksheet = workbook.addWorksheet('Engineering Analysis - SKS Format');

  // Add header section
  worksheet.mergeCells('A1:L1');
  worksheet.getCell('A1').value = 'SKS ENGINEERING ANALYSIS REPORT';
  worksheet.getCell('A1').font = { size: 16, bold: true };
  worksheet.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
  worksheet.getCell('A1').fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4472C4' }
  };
  worksheet.getCell('A1').font.color = { argb: 'FFFFFFFF' };

  // Drawing information
  const session = run.workspace.inspectionSession;
  const drawing = session.drawing;
  worksheet.getCell('A3').value = 'Part Number:';
  worksheet.getCell('B3').value = session.partNumber || 'N/A';
  worksheet.getCell('A4').value = 'Drawing Name:';
  worksheet.getCell('B4').value = drawing?.name || 'N/A';
  worksheet.getCell('A5').value = 'Revision:';
  worksheet.getCell('B5').value = session.revision || drawing?.revision || 'N/A';
  worksheet.getCell('A6').value = 'Page Number:';
  worksheet.getCell('B6').value = run.pageNumber;
  worksheet.getCell('A7').value = 'Analyzed By:';
  worksheet.getCell('B7').value = run.initiatedBy?.name || 'Unknown';
  worksheet.getCell('A8').value = 'Analysis Date:';
  worksheet.getCell('B8').value = new Date(run.createdAt).toLocaleDateString();

  // Make info section bold
  for (let i = 3; i <= 8; i++) {
    worksheet.getCell(`A${i}`).font = { bold: true };
  }

  // Column headers (row 10)
  const headers = [
    { key: 'index', header: '#', width: 6 },
    { key: 'dimensionText', header: 'Original Dimension', width: 20 },
    { key: 'parameterName', header: 'Parameter Name', width: 25 },
    { key: 'value', header: 'Value', width: 12 },
    { key: 'unit', header: 'Unit', width: 10 },
    { key: 'page', header: 'Page', width: 8 },
    { key: 'view', header: 'View Reference', width: 15 },
    { key: 'confidence', header: 'Confidence', width: 12 },
    { key: 'status', header: 'Status', width: 15 },
    { key: 'reviewedBy', header: 'Reviewed By', width: 20 },
    { key: 'comment', header: 'Review Comment', width: 30 },
    { key: 'explanation', header: 'AI Explanation', width: 35 }
  ];

  const headerRow = worksheet.getRow(10);
  headers.forEach((col, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = col.header;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4472C4' }
    };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
    worksheet.getColumn(index + 1).width = col.width;
  });

  // Data rows
  run.candidates.forEach((candidate: EngineeringCandidate, index: number) => {
    const latestReview = candidate.reviews[0];
    const status = latestReview ? latestReview.decision : 'PENDING';
    
    // Get correction if exists (for CORRECT decision)
    const correctionReview = candidate.reviews.find(
      (review) => review.decision === 'CORRECT' && review.correction
    );
    
    // Parse correction JSON if it exists
    let correction: any = null;
    if (correctionReview?.correction) {
      try {
        correction = JSON.parse(correctionReview.correction);
      } catch (e) {
        console.error('Failed to parse correction JSON:', e);
      }
    }
    
    // Use corrected values if available, otherwise use original AI values
    const displayParameterName = correction?.normalizedParameterName || candidate.normalizedParameterName || '';
    const displayValue = correction?.value !== undefined && correction?.value !== null 
      ? String(correction.value) 
      : (candidate.value || '');
    const displayUnit = correction?.unit || candidate.unit || '';
    const displayPage = correction?.pageNumber || candidate.pageNumber;
    const displayView = correction?.viewReference || candidate.viewReference || '';
    
    const row = worksheet.addRow({
      index: index + 1,
      dimensionText: candidate.originalDimensionText || '',
      parameterName: displayParameterName,
      value: displayValue,
      unit: displayUnit,
      page: displayPage,
      view: displayView,
      confidence: `${(candidate.confidence * 100).toFixed(1)}%`,
      status: status,
      reviewedBy: latestReview?.reviewer?.name || '',
      comment: latestReview?.comment || '',
      explanation: candidate.explanation || ''
    });

    // Apply status-based coloring
    const statusCell = row.getCell(9); // Status column
    if (status === 'ACCEPT') {
      statusCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF92D050' } // Green
      };
      statusCell.font = { bold: true };
    } else if (status === 'REJECT') {
      statusCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFF6B6B' } // Red
      };
      statusCell.font = { bold: true };
    } else if (status === 'CORRECT') {
      statusCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFD966' } // Orange
      };
      statusCell.font = { bold: true };
    } else {
      statusCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD3D3D3' } // Gray
      };
    }

    // Apply borders to all cells
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
      cell.alignment = { vertical: 'top', wrapText: true };
    });
  });

  // Add summary section at the bottom
  const summaryRow = worksheet.rowCount + 2;
  const acceptCount = run.candidates.filter((c: EngineeringCandidate) => 
    c.reviews[0]?.decision === 'ACCEPT'
  ).length;
  const correctCount = run.candidates.filter((c: EngineeringCandidate) => 
    c.reviews[0]?.decision === 'CORRECT'
  ).length;
  const rejectCount = run.candidates.filter((c: EngineeringCandidate) => 
    c.reviews[0]?.decision === 'REJECT'
  ).length;
  const pendingCount = run.candidates.filter((c: EngineeringCandidate) => 
    !c.reviews[0]
  ).length;

  worksheet.getCell(`A${summaryRow}`).value = 'SUMMARY:';
  worksheet.getCell(`A${summaryRow}`).font = { bold: true, size: 12 };
  worksheet.getCell(`B${summaryRow}`).value = `Total: ${run.candidates.length}`;
  worksheet.getCell(`C${summaryRow}`).value = `Accepted: ${acceptCount}`;
  worksheet.getCell(`D${summaryRow}`).value = `Corrected: ${correctCount}`;
  worksheet.getCell(`E${summaryRow}`).value = `Rejected: ${rejectCount}`;
  worksheet.getCell(`F${summaryRow}`).value = `Pending: ${pendingCount}`;

  // Save file
  const reportsDir = path.join(__dirname, '../../reports');
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }

  const fileName = `Engineering_Analysis_SKS_${run.id}_${Date.now()}.xlsx`;
  const filePath = path.join(reportsDir, fileName);

  return workbook.xlsx.writeFile(filePath).then(() => filePath);
}

/**
 * Create Standard format Excel (simple table)
 */
async function createStandardFormatExcel(workbook: ExcelJS.Workbook, run: any): Promise<string> {
  const worksheet = workbook.addWorksheet('Engineering Analysis');

  // Simple header
  worksheet.mergeCells('A1:J1');
  worksheet.getCell('A1').value = 'Engineering Analysis Export';
  worksheet.getCell('A1').font = { size: 14, bold: true };
  worksheet.getCell('A1').alignment = { horizontal: 'center' };

  // Column headers
  const headers = [
    'Index',
    'Original Dimension',
    'Parameter Name',
    'Value',
    'Unit',
    'Page',
    'View',
    'Confidence',
    'Status',
    'Review Comment'
  ];

  const headerRow = worksheet.getRow(3);
  headers.forEach((header, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = header;
    cell.font = { bold: true };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE7E6E6' }
    };
  });

  // Auto-fit columns
  worksheet.columns = [
    { width: 8 },
    { width: 25 },
    { width: 25 },
    { width: 12 },
    { width: 10 },
    { width: 8 },
    { width: 15 },
    { width: 12 },
    { width: 15 },
    { width: 35 }
  ];

  // Data rows
  run.candidates.forEach((candidate: EngineeringCandidate, index: number) => {
    const latestReview = candidate.reviews[0];
    
    // Get correction if exists (for CORRECT decision)
    const correctionReview = candidate.reviews.find(
      (review) => review.decision === 'CORRECT' && review.correction
    );
    
    // Parse correction JSON if it exists
    let correction: any = null;
    if (correctionReview?.correction) {
      try {
        correction = JSON.parse(correctionReview.correction);
      } catch (e) {
        console.error('Failed to parse correction JSON:', e);
      }
    }
    
    // Use corrected values if available, otherwise use original AI values
    const displayParameterName = correction?.normalizedParameterName || candidate.normalizedParameterName || '';
    const displayValue = correction?.value !== undefined && correction?.value !== null 
      ? String(correction.value) 
      : (candidate.value || '');
    const displayUnit = correction?.unit || candidate.unit || '';
    const displayPage = correction?.pageNumber || candidate.pageNumber;
    const displayView = correction?.viewReference || candidate.viewReference || '';
    
    worksheet.addRow([
      index + 1,
      candidate.originalDimensionText,
      displayParameterName,
      displayValue,
      displayUnit,
      displayPage,
      displayView,
      `${(candidate.confidence * 100).toFixed(1)}%`,
      latestReview ? latestReview.decision : 'PENDING',
      latestReview?.comment || ''
    ]);
  });

  // Save file
  const reportsDir = path.join(__dirname, '../../reports');
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }

  const fileName = `Engineering_Analysis_Standard_${run.id}_${Date.now()}.xlsx`;
  const filePath = path.join(reportsDir, fileName);

  return workbook.xlsx.writeFile(filePath).then(() => filePath);
}
