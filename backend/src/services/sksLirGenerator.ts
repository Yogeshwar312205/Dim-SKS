/**
 * SKS LIR Report Generator Service
 * 
 * Generates Excel-based Layout Inspection Reports (LIR) using the configured template
 */

import ExcelJS from 'exceljs';
import { getTemplateConfig, isTemplateConfigured } from '../config/sksLirTemplate';
import path from 'path';
import fs from 'fs/promises';

export interface LirReportData {
  reportNumber: string;
  date: string;
  inspector: string;
  partNumber: string;
  partName: string;
  revision: string;
  batchNumber: string;
  items: LirReportItem[];
}

export interface LirReportItem {
  sequence: number;
  characteristicNumber?: string;
  characteristicName: string;
  specification?: string;
  upperTolerance?: number;
  lowerTolerance?: number;
  unit?: string;
  measurementMethod: string;
  actualValue?: string;
  actualNumeric?: number;
  evaluationStatus: string;
  remarks?: string;
}

/**
 * Generate SKS LIR Excel report
 */
export async function generateSksLirReport(
  reportData: LirReportData,
  outputPath: string
): Promise<{ success: boolean; filePath?: string; error?: string }> {
  try {
    // Check if template is configured
    if (!isTemplateConfigured()) {
      return {
        success: false,
        error: 'Template not configured. Please configure the SKS LIR template.'
      };
    }

    const config = getTemplateConfig();
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(config.worksheetName);

    // Set up metadata/header section
    worksheet.getCell(config.metadata.reportNumberCell).value = reportData.reportNumber;
    worksheet.getCell(config.metadata.dateCell).value = reportData.date;
    worksheet.getCell(config.metadata.inspectorCell).value = reportData.inspector;
    worksheet.getCell(config.metadata.partNumberCell).value = reportData.partNumber;
    worksheet.getCell(config.metadata.partNameCell).value = reportData.partName;
    worksheet.getCell(config.metadata.revisionCell).value = reportData.revision;
    worksheet.getCell(config.metadata.batchNumberCell).value = reportData.batchNumber;

    // Style header cells
    ['B1', 'B2', 'B3', 'F1', 'F2', 'F3', 'F4'].forEach(cellAddr => {
      const cell = worksheet.getCell(cellAddr);
      cell.font = { bold: true };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    });

    // Add labels
    worksheet.getCell('A1').value = 'Report Number:';
    worksheet.getCell('A2').value = 'Date:';
    worksheet.getCell('A3').value = 'Inspector:';
    worksheet.getCell('E1').value = 'Part Number:';
    worksheet.getCell('E2').value = 'Part Name:';
    worksheet.getCell('E3').value = 'Revision:';
    worksheet.getCell('E4').value = 'Batch:';

    // Set up column headers
    const headerRow = config.headerRows;
    const headers = [
      { col: config.columnMapping.sequence, label: 'Item #', width: 8 },
      { col: config.columnMapping.characteristicNumber, label: 'Char No.', width: 12 },
      { col: config.columnMapping.characteristicName, label: 'Characteristic', width: 25 },
      { col: config.columnMapping.specification, label: 'Nominal', width: 12 },
      { col: config.columnMapping.upperTolerance, label: '+Tol', width: 10 },
      { col: config.columnMapping.lowerTolerance, label: '-Tol', width: 10 },
      { col: config.columnMapping.unit, label: 'Unit', width: 8 },
      { col: config.columnMapping.measurementMethod, label: 'Method', width: 15 },
      { col: config.columnMapping.actualValue, label: 'Measured', width: 12 },
      { col: config.columnMapping.deviation, label: 'Deviation', width: 12 },
      { col: config.columnMapping.status, label: 'Result', width: 10 },
      { col: config.columnMapping.remarks, label: 'Remarks', width: 20 }
    ];

    headers.forEach(header => {
      const cell = worksheet.getCell(`${header.col}${headerRow}`);
      cell.value = header.label;
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF4472C4' }
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
      
      // Set column width
      const colLetter = header.col;
      const column = worksheet.getColumn(colLetter);
      column.width = header.width;
    });

    // Add data rows
    reportData.items.forEach((item, index) => {
      const rowNum = config.dataStartRow + index;
      
      // Calculate deviation if numeric
      let deviation = '';
      if (item.actualNumeric !== undefined && item.actualNumeric !== null && item.specification) {
        const nominal = parseFloat(item.specification);
        if (!isNaN(nominal)) {
          deviation = (item.actualNumeric - nominal).toFixed(3);
        }
      }

      // Set cell values
      worksheet.getCell(`${config.columnMapping.sequence}${rowNum}`).value = item.sequence;
      worksheet.getCell(`${config.columnMapping.characteristicNumber}${rowNum}`).value = item.characteristicNumber || '';
      worksheet.getCell(`${config.columnMapping.characteristicName}${rowNum}`).value = item.characteristicName;
      worksheet.getCell(`${config.columnMapping.specification}${rowNum}`).value = item.specification || '';
      worksheet.getCell(`${config.columnMapping.upperTolerance}${rowNum}`).value = item.upperTolerance ?? '';
      worksheet.getCell(`${config.columnMapping.lowerTolerance}${rowNum}`).value = item.lowerTolerance ?? '';
      worksheet.getCell(`${config.columnMapping.unit}${rowNum}`).value = item.unit || '';
      worksheet.getCell(`${config.columnMapping.measurementMethod}${rowNum}`).value = item.measurementMethod;
      worksheet.getCell(`${config.columnMapping.actualValue}${rowNum}`).value = item.actualValue || '';
      worksheet.getCell(`${config.columnMapping.deviation}${rowNum}`).value = deviation;
      worksheet.getCell(`${config.columnMapping.status}${rowNum}`).value = item.evaluationStatus;
      worksheet.getCell(`${config.columnMapping.remarks}${rowNum}`).value = item.remarks || '';

      // Style status cell based on result
      const statusCell = worksheet.getCell(`${config.columnMapping.status}${rowNum}`);
      statusCell.font = { bold: true };
      statusCell.alignment = { horizontal: 'center', vertical: 'middle' };
      
      if (item.evaluationStatus === 'PASS') {
        statusCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFC6EFCE' }
        };
        statusCell.font = { ...statusCell.font, color: { argb: 'FF006100' } };
      } else if (item.evaluationStatus === 'FAIL') {
        statusCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFFC7CE' }
        };
        statusCell.font = { ...statusCell.font, color: { argb: 'FF9C0006' } };
      } else if (item.evaluationStatus === 'UNRESOLVED_CRITERIA') {
        statusCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFFEB9C' }
        };
        statusCell.font = { ...statusCell.font, color: { argb: 'FF9C6500' } };
      }

      // Add borders to all data cells
      headers.forEach(header => {
        const cell = worksheet.getCell(`${header.col}${rowNum}`);
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
        cell.alignment = { vertical: 'middle' };
      });
    });

    // Ensure reports directory exists
    const reportsDir = path.dirname(outputPath);
    await fs.mkdir(reportsDir, { recursive: true });

    // Write the file
    await workbook.xlsx.writeFile(outputPath);

    return {
      success: true,
      filePath: outputPath
    };
  } catch (error: any) {
    console.error('Error generating SKS LIR report:', error);
    return {
      success: false,
      error: error.message || 'Failed to generate report'
    };
  }
}

/**
 * Generate filename for LIR report
 */
export function generateLirFilename(reportNumber: string, partNumber: string): string {
  const timestamp = Date.now();
  const sanitizedReportNo = reportNumber.replace(/[^a-zA-Z0-9-]/g, '_');
  const sanitizedPartNo = partNumber.replace(/[^a-zA-Z0-9-]/g, '_');
  return `SKS_LIR_${sanitizedReportNo}_${sanitizedPartNo}_${timestamp}.xlsx`;
}
