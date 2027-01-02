/**
 * Layout Inspection Report (LIR) Excel Generator
 * 
 * Generates comprehensive Excel reports with multiple sheets:
 * - Summary: Report metadata and statistics
 * - Details: Full characteristics table with all data
 * - Raw Data: Complete observation history with timestamps
 */

import ExcelJS from 'exceljs';

interface LirReportData {
  reportNumber: string;
  inspectionDate: Date;
  customerName: string | null;
  partDescription: string | null;
  partNumber: string | null;
  lotBatchNumber: string | null;
  sksDrawingNumber: string | null;
  sksDrawingRevision: string | null;
  customerDrawingRevision: string | null;
  inspectorName: string;
  engineerName: string;
  createdAt: Date;
  updatedAt: Date;
  characteristics: LirCharacteristic[];
}

interface LirCharacteristic {
  serialNumber: number;
  parameterName: string;
  originalDimensionText: string;
  specificationMin: number | null;
  specificationMax: number | null;
  nominalValue: number | null;
  toleranceType: string | null;
  unit: string | null;
  mmr: string | null;
  observation1: number | null;
  observation2: number | null;
  observation3: number | null;
  observation4: number | null;
  observation5: number | null;
  evaluationStatus: string;
  engineerApprovalStatus: string;
  engineerComment: string | null;
  engineerApprovedAt: Date | null;
  confidence: number | null;
}

export class LirExcelGenerator {
  private workbook: ExcelJS.Workbook;

  constructor() {
    this.workbook = new ExcelJS.Workbook();
    this.workbook.creator = 'SKS Engineering Analysis';
    this.workbook.created = new Date();
  }

  /**
   * Generate Excel workbook
   */
  async generate(data: LirReportData): Promise<Buffer> {
    this.createSummarySheet(data);
    this.createDetailsSheet(data);
    this.createRawDataSheet(data);

    const buffer = await this.workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  /**
   * Create Summary Sheet with metadata and statistics
   */
  private createSummarySheet(data: LirReportData) {
    const sheet = this.workbook.addWorksheet('Summary', {
      properties: { tabColor: { argb: '4472C4' } }
    });

    let currentRow = 1;

    // Title
    sheet.mergeCells(`A${currentRow}:D${currentRow}`);
    const titleCell = sheet.getCell(`A${currentRow}`);
    titleCell.value = 'SKS LAYOUT INSPECTION REPORT (LIR)';
    titleCell.font = { size: 16, bold: true, color: { argb: '4472C4' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(currentRow).height = 30;
    currentRow += 2;

    // Report Information Section
    this.addSectionHeader(sheet, currentRow, 'Report Information');
    currentRow++;

    const reportInfo = [
      ['Report Number:', data.reportNumber],
      ['Inspection Date:', this.formatDate(data.inspectionDate)],
      ['Report Generated:', this.formatDateTime(data.createdAt)],
      ['Last Updated:', this.formatDateTime(data.updatedAt)]
    ];

    reportInfo.forEach(([label, value]) => {
      sheet.getCell(`A${currentRow}`).value = label;
      sheet.getCell(`A${currentRow}`).font = { bold: true };
      sheet.getCell(`B${currentRow}`).value = value;
      currentRow++;
    });
    currentRow++;

    // Part Information Section
    this.addSectionHeader(sheet, currentRow, 'Part Information');
    currentRow++;

    const partInfo = [
      ['Customer Name:', data.customerName || '-'],
      ['Part Number:', data.partNumber || '-'],
      ['Part Description:', data.partDescription || '-'],
      ['Lot/Batch Number:', data.lotBatchNumber || '-'],
      ['SKS Drawing Number:', data.sksDrawingNumber || '-'],
      ['SKS Drawing Revision:', data.sksDrawingRevision || '-'],
      ['Customer Drawing Revision:', data.customerDrawingRevision || '-']
    ];

    partInfo.forEach(([label, value]) => {
      sheet.getCell(`A${currentRow}`).value = label;
      sheet.getCell(`A${currentRow}`).font = { bold: true };
      sheet.getCell(`B${currentRow}`).value = value;
      currentRow++;
    });
    currentRow++;

    // Personnel Section
    this.addSectionHeader(sheet, currentRow, 'Personnel');
    currentRow++;

    const personnel = [
      ['Inspector:', data.inspectorName || '-'],
      ['Engineer:', data.engineerName || '-']
    ];

    personnel.forEach(([label, value]) => {
      sheet.getCell(`A${currentRow}`).value = label;
      sheet.getCell(`A${currentRow}`).font = { bold: true };
      sheet.getCell(`B${currentRow}`).value = value;
      currentRow++;
    });
    currentRow++;

    // Statistics Section
    this.addSectionHeader(sheet, currentRow, 'Inspection Statistics');
    currentRow++;

    const totalCharacteristics = data.characteristics.length;
    const okCount = data.characteristics.filter(c => c.evaluationStatus === 'OK').length;
    const notOkCount = data.characteristics.filter(c => c.evaluationStatus === 'NOT_OK').length;
    const partialCount = data.characteristics.filter(c => c.evaluationStatus === 'PARTIAL').length;
    const pendingCount = data.characteristics.filter(c => c.evaluationStatus === 'PENDING').length;
    const approvedCount = data.characteristics.filter(c => c.engineerApprovalStatus === 'APPROVED').length;
    const rejectedCount = data.characteristics.filter(c => c.engineerApprovalStatus === 'REJECTED').length;
    const pendingApprovalCount = data.characteristics.filter(c => c.engineerApprovalStatus === 'PENDING').length;

    const passRate = totalCharacteristics > 0 ? ((okCount / totalCharacteristics) * 100).toFixed(2) : '0.00';
    const approvalRate = totalCharacteristics > 0 ? ((approvedCount / totalCharacteristics) * 100).toFixed(2) : '0.00';

    const statistics = [
      ['Total Characteristics:', totalCharacteristics],
      ['', ''],
      ['Evaluation Status:', ''],
      ['  ✓ OK:', okCount],
      ['  ✗ NOT OK:', notOkCount],
      ['  ◐ Partial:', partialCount],
      ['  ⧗ Pending:', pendingCount],
      ['Pass Rate:', `${passRate}%`],
      ['', ''],
      ['Approval Status:', ''],
      ['  ✓ Approved:', approvedCount],
      ['  ✗ Rejected:', rejectedCount],
      ['  ⧗ Pending Approval:', pendingApprovalCount],
      ['Approval Rate:', `${approvalRate}%`]
    ];

    statistics.forEach(([label, value]) => {
      const labelCell = sheet.getCell(`A${currentRow}`);
      labelCell.value = label;
      if (typeof label === 'string' && !label.startsWith(' ')) {
        labelCell.font = { bold: true };
      }
      
      const valueCell = sheet.getCell(`B${currentRow}`);
      valueCell.value = value;
      
      // Color coding for status counts
      if (typeof label === 'string') {
        if (label.includes('OK:') && !label.includes('NOT')) {
          valueCell.font = { color: { argb: '008000' }, bold: true };
        } else if (label.includes('NOT OK:') || label.includes('Rejected:')) {
          valueCell.font = { color: { argb: 'FF0000' }, bold: true };
        }
      }
      
      currentRow++;
    });

    // Set column widths
    sheet.getColumn('A').width = 25;
    sheet.getColumn('B').width = 35;
    sheet.getColumn('C').width = 20;
    sheet.getColumn('D').width = 20;
  }

  /**
   * Create Details Sheet with full characteristics table
   */
  private createDetailsSheet(data: LirReportData) {
    const sheet = this.workbook.addWorksheet('Details', {
      properties: { tabColor: { argb: '70AD47' } }
    });

    // Title
    sheet.mergeCells('A1:P1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = `Layout Inspection Report - ${data.reportNumber}`;
    titleCell.font = { size: 14, bold: true, color: { argb: '70AD47' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 25;

    // Headers
    const headers = [
      'S. No.',
      'Parameter Name',
      'Original Text',
      'Spec Min',
      'Spec Max',
      'Nominal',
      'Tolerance Type',
      'Unit',
      'MMR',
      'Obs 1',
      'Obs 2',
      'Obs 3',
      'Obs 4',
      'Obs 5',
      'Evaluation',
      'Approval Status'
    ];

    const headerRow = sheet.getRow(3);
    headers.forEach((header, index) => {
      const cell = headerRow.getCell(index + 1);
      cell.value = header;
      cell.font = { bold: true, color: { argb: 'FFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '4472C4' }
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });
    sheet.getRow(3).height = 30;

    // Data rows
    let rowIndex = 4;
    data.characteristics.forEach((char) => {
      const row = sheet.getRow(rowIndex);
      
      const rowData = [
        char.serialNumber,
        char.parameterName,
        char.originalDimensionText,
        this.formatNumber(char.specificationMin),
        this.formatNumber(char.specificationMax),
        this.formatNumber(char.nominalValue),
        char.toleranceType || '-',
        char.unit || '-',
        char.mmr || '-',
        this.formatNumber(char.observation1),
        this.formatNumber(char.observation2),
        this.formatNumber(char.observation3),
        this.formatNumber(char.observation4),
        this.formatNumber(char.observation5),
        char.evaluationStatus || 'PENDING',
        char.engineerApprovalStatus || 'PENDING'
      ];

      rowData.forEach((value, colIndex) => {
        const cell = row.getCell(colIndex + 1);
        cell.value = value;
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };

        // Color coding for status
        if (colIndex === 14) { // Evaluation status
          if (value === 'OK') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'C6EFCE' } };
            cell.font = { color: { argb: '006100' }, bold: true };
          } else if (value === 'NOT_OK') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC7CE' } };
            cell.font = { color: { argb: '9C0006' }, bold: true };
          }
        } else if (colIndex === 15) { // Approval status
          if (value === 'APPROVED') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'C6EFCE' } };
            cell.font = { color: { argb: '006100' }, bold: true };
          } else if (value === 'REJECTED') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC7CE' } };
            cell.font = { color: { argb: '9C0006' }, bold: true };
          }
        }
      });

      rowIndex++;
    });

    // Set column widths
    const columnWidths = [8, 25, 25, 12, 12, 12, 15, 10, 15, 10, 10, 10, 10, 10, 15, 15];
    columnWidths.forEach((width, index) => {
      sheet.getColumn(index + 1).width = width;
    });

    // Freeze header rows
    sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 3 }];

    // Auto-filter
    sheet.autoFilter = {
      from: { row: 3, column: 1 },
      to: { row: 3, column: headers.length }
    };
  }

  /**
   * Create Raw Data Sheet with complete observation history
   */
  private createRawDataSheet(data: LirReportData) {
    const sheet = this.workbook.addWorksheet('Raw Data', {
      properties: { tabColor: { argb: 'FFC000' } }
    });

    // Title
    sheet.mergeCells('A1:L1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = `Raw Observation Data - ${data.reportNumber}`;
    titleCell.font = { size: 14, bold: true, color: { argb: 'FFC000' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 25;

    // Headers
    const headers = [
      'S. No.',
      'Parameter Name',
      'Original Text',
      'Spec Min',
      'Spec Max',
      'Observation Number',
      'Measured Value',
      'Within Spec',
      'MMR',
      'Confidence',
      'Last Updated',
      'Engineer Comment'
    ];

    const headerRow = sheet.getRow(3);
    headers.forEach((header, index) => {
      const cell = headerRow.getCell(index + 1);
      cell.value = header;
      cell.font = { bold: true, color: { argb: 'FFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'ED7D31' }
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });
    sheet.getRow(3).height = 30;

    // Data rows - one row per observation
    let rowIndex = 4;
    data.characteristics.forEach((char) => {
      const observations = [
        { num: 1, value: char.observation1 },
        { num: 2, value: char.observation2 },
        { num: 3, value: char.observation3 },
        { num: 4, value: char.observation4 },
        { num: 5, value: char.observation5 }
      ];

      observations.forEach((obs) => {
        if (obs.value !== null && obs.value !== undefined) {
          const row = sheet.getRow(rowIndex);
          
          // Check if within spec
          let withinSpec = '-';
          if (char.specificationMin !== null && char.specificationMax !== null && obs.value !== null) {
            withinSpec = (obs.value >= char.specificationMin && obs.value <= char.specificationMax) ? 'YES' : 'NO';
          }

          const rowData = [
            char.serialNumber,
            char.parameterName,
            char.originalDimensionText,
            this.formatNumber(char.specificationMin),
            this.formatNumber(char.specificationMax),
            `Obs ${obs.num}`,
            this.formatNumber(obs.value),
            withinSpec,
            char.mmr || '-',
            char.confidence !== null ? `${(char.confidence * 100).toFixed(1)}%` : '-',
            char.engineerApprovedAt ? this.formatDateTime(char.engineerApprovedAt) : '-',
            char.engineerComment || '-'
          ];

          rowData.forEach((value, colIndex) => {
            const cell = row.getCell(colIndex + 1);
            cell.value = value;
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            cell.border = {
              top: { style: 'thin' },
              left: { style: 'thin' },
              bottom: { style: 'thin' },
              right: { style: 'thin' }
            };

            // Color coding for within spec
            if (colIndex === 7) { // Within Spec column
              if (value === 'YES') {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'C6EFCE' } };
                cell.font = { color: { argb: '006100' }, bold: true };
              } else if (value === 'NO') {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC7CE' } };
                cell.font = { color: { argb: '9C0006' }, bold: true };
              }
            }
          });

          rowIndex++;
        }
      });
    });

    // Set column widths
    const columnWidths = [8, 25, 25, 12, 12, 15, 15, 12, 15, 12, 20, 30];
    columnWidths.forEach((width, index) => {
      sheet.getColumn(index + 1).width = width;
    });

    // Freeze header rows
    sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 3 }];

    // Auto-filter
    sheet.autoFilter = {
      from: { row: 3, column: 1 },
      to: { row: 3, column: headers.length }
    };
  }

  /**
   * Add section header with styling
   */
  private addSectionHeader(sheet: ExcelJS.Worksheet, row: number, title: string) {
    sheet.mergeCells(`A${row}:D${row}`);
    const cell = sheet.getCell(`A${row}`);
    cell.value = title;
    cell.font = { size: 12, bold: true, color: { argb: 'FFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '4472C4' }
    };
    cell.alignment = { horizontal: 'left', vertical: 'middle' };
    sheet.getRow(row).height = 25;
  }

  /**
   * Format date
   */
  private formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit'
    });
  }

  /**
   * Format date with time
   */
  private formatDateTime(date: Date): string {
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * Format number with fixed decimals
   */
  private formatNumber(value: number | null | undefined): string | number {
    if (value === null || value === undefined) {
      return '-';
    }
    return parseFloat(value.toFixed(2));
  }
}
