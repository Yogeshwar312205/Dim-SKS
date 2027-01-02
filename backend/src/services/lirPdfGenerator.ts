/**
 * Layout Inspection Report (LIR) PDF Generator
 * 
 * Generates professional PDF reports in SKS format with:
 * - Header with logo and metadata
 * - Characteristics table (Serial #, Parameter, Spec Min/Max, MMR, 5 Observations, OK/NOT_OK)
 * - Footer with signatures
 */

import PDFDocument from 'pdfkit';
import { Readable } from 'stream';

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
  characteristics: LirCharacteristic[];
}

interface LirCharacteristic {
  serialNumber: number;
  parameterName: string;
  specificationMin: number | null;
  specificationMax: number | null;
  nominalValue: number | null;
  toleranceType: string | null;
  mmr: string | null;
  observation1: number | null;
  observation2: number | null;
  observation3: number | null;
  observation4: number | null;
  observation5: number | null;
  evaluationStatus: string;
  engineerApprovalStatus: string;
}

export class LirPdfGenerator {
  private doc: PDFKit.PDFDocument;
  private pageWidth = 595.28; // A4 width in points
  private pageHeight = 841.89; // A4 height in points
  private margin = 40;
  private currentY = 0;

  constructor() {
    this.doc = new PDFDocument({
      size: 'A4',
      margin: this.margin,
      bufferPages: true
    });
  }

  /**
   * Generate PDF report
   */
  async generate(data: LirReportData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];

      this.doc.on('data', (chunk) => chunks.push(chunk));
      this.doc.on('end', () => resolve(Buffer.concat(chunks)));
      this.doc.on('error', reject);

      try {
        this.drawHeader(data);
        this.drawMetadata(data);
        this.drawCharacteristicsTable(data.characteristics);
        this.drawFooter(data);
        this.doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Get readable stream for response
   */
  getStream(): Readable {
    return this.doc;
  }

  /**
   * Draw report header
   */
  private drawHeader(data: LirReportData) {
    this.currentY = this.margin;

    // Company name
    this.doc
      .fontSize(20)
      .font('Helvetica-Bold')
      .text('SKS ENGINEERING ANALYSIS', this.margin, this.currentY, {
        width: this.pageWidth - 2 * this.margin,
        align: 'center'
      });

    this.currentY += 30;

    // Report title
    this.doc
      .fontSize(16)
      .font('Helvetica-Bold')
      .text('LAYOUT INSPECTION REPORT (LIR)', this.margin, this.currentY, {
        width: this.pageWidth - 2 * this.margin,
        align: 'center'
      });

    this.currentY += 25;

    // Horizontal line
    this.doc
      .moveTo(this.margin, this.currentY)
      .lineTo(this.pageWidth - this.margin, this.currentY)
      .lineWidth(2)
      .stroke();

    this.currentY += 15;
  }

  /**
   * Draw metadata section
   */
  private drawMetadata(data: LirReportData) {
    const leftX = this.margin;
    const rightX = this.pageWidth / 2 + 10;
    const lineHeight = 18;
    const labelWidth = 140;

    this.doc.fontSize(10).font('Helvetica');

    // Left column
    let yPos = this.currentY;

    this.drawLabelValue('Report Number:', data.reportNumber || '-', leftX, yPos, labelWidth);
    yPos += lineHeight;

    this.drawLabelValue('Inspection Date:', this.formatDate(data.inspectionDate), leftX, yPos, labelWidth);
    yPos += lineHeight;

    this.drawLabelValue('Customer Name:', data.customerName || '-', leftX, yPos, labelWidth);
    yPos += lineHeight;

    this.drawLabelValue('Part Number:', data.partNumber || '-', leftX, yPos, labelWidth);
    yPos += lineHeight;

    this.drawLabelValue('Part Description:', data.partDescription || '-', leftX, yPos, labelWidth);
    yPos += lineHeight;

    this.drawLabelValue('Lot/Batch Number:', data.lotBatchNumber || '-', leftX, yPos, labelWidth);

    // Right column
    yPos = this.currentY;

    this.drawLabelValue('SKS Drawing Number:', data.sksDrawingNumber || '-', rightX, yPos, labelWidth);
    yPos += lineHeight;

    this.drawLabelValue('SKS Drawing Rev:', data.sksDrawingRevision || '-', rightX, yPos, labelWidth);
    yPos += lineHeight;

    this.drawLabelValue('Customer Dwg Rev:', data.customerDrawingRevision || '-', rightX, yPos, labelWidth);
    yPos += lineHeight;

    this.drawLabelValue('Inspector:', data.inspectorName || '-', rightX, yPos, labelWidth);
    yPos += lineHeight;

    this.drawLabelValue('Engineer:', data.engineerName || '-', rightX, yPos, labelWidth);

    this.currentY += (lineHeight * 6) + 10;

    // Horizontal line
    this.doc
      .moveTo(this.margin, this.currentY)
      .lineTo(this.pageWidth - this.margin, this.currentY)
      .lineWidth(1)
      .stroke();

    this.currentY += 15;
  }

  /**
   * Draw label-value pair
   */
  private drawLabelValue(label: string, value: string, x: number, y: number, labelWidth: number) {
    this.doc
      .font('Helvetica-Bold')
      .text(label, x, y, { width: labelWidth, continued: true })
      .font('Helvetica')
      .text(' ' + value);
  }

  /**
   * Draw characteristics table
   */
  private drawCharacteristicsTable(characteristics: LirCharacteristic[]) {
    const tableTop = this.currentY;
    const tableLeft = this.margin;
    const tableWidth = this.pageWidth - 2 * this.margin;

    // Column widths
    const colWidths = {
      serial: 30,
      parameter: 80,
      specMin: 45,
      specMax: 45,
      mmr: 50,
      obs1: 35,
      obs2: 35,
      obs3: 35,
      obs4: 35,
      obs5: 35,
      remark: 50
    };

    // Table header
    this.doc.fontSize(8).font('Helvetica-Bold');

    let xPos = tableLeft;
    const headerY = this.currentY;
    const rowHeight = 35;

    // Draw header cells
    this.drawCell('S. No.', xPos, headerY, colWidths.serial, rowHeight, true);
    xPos += colWidths.serial;

    this.drawCell('Parameter Name', xPos, headerY, colWidths.parameter, rowHeight, true);
    xPos += colWidths.parameter;

    this.drawCell('Spec Min', xPos, headerY, colWidths.specMin, rowHeight, true);
    xPos += colWidths.specMin;

    this.drawCell('Spec Max', xPos, headerY, colWidths.specMax, rowHeight, true);
    xPos += colWidths.specMax;

    this.drawCell('MMR', xPos, headerY, colWidths.mmr, rowHeight, true);
    xPos += colWidths.mmr;

    this.drawCell('Obs 1', xPos, headerY, colWidths.obs1, rowHeight, true);
    xPos += colWidths.obs1;

    this.drawCell('Obs 2', xPos, headerY, colWidths.obs2, rowHeight, true);
    xPos += colWidths.obs2;

    this.drawCell('Obs 3', xPos, headerY, colWidths.obs3, rowHeight, true);
    xPos += colWidths.obs3;

    this.drawCell('Obs 4', xPos, headerY, colWidths.obs4, rowHeight, true);
    xPos += colWidths.obs4;

    this.drawCell('Obs 5', xPos, headerY, colWidths.obs5, rowHeight, true);
    xPos += colWidths.obs5;

    this.drawCell('Remark', xPos, headerY, colWidths.remark, rowHeight, true);

    this.currentY += rowHeight;

    // Data rows
    this.doc.font('Helvetica');

    for (const char of characteristics) {
      // Check if we need a new page
      if (this.currentY + rowHeight > this.pageHeight - 100) {
        this.doc.addPage();
        this.currentY = this.margin;
      }

      xPos = tableLeft;
      const dataY = this.currentY;

      // Serial number
      this.drawCell(char.serialNumber.toString(), xPos, dataY, colWidths.serial, rowHeight, false);
      xPos += colWidths.serial;

      // Parameter name
      this.drawCell(char.parameterName || '-', xPos, dataY, colWidths.parameter, rowHeight, false);
      xPos += colWidths.parameter;

      // Spec Min
      this.drawCell(this.formatNumber(char.specificationMin), xPos, dataY, colWidths.specMin, rowHeight, false);
      xPos += colWidths.specMin;

      // Spec Max
      this.drawCell(this.formatNumber(char.specificationMax), xPos, dataY, colWidths.specMax, rowHeight, false);
      xPos += colWidths.specMax;

      // MMR
      this.drawCell(char.mmr || '-', xPos, dataY, colWidths.mmr, rowHeight, false);
      xPos += colWidths.mmr;

      // Observations
      this.drawCell(this.formatNumber(char.observation1), xPos, dataY, colWidths.obs1, rowHeight, false);
      xPos += colWidths.obs1;

      this.drawCell(this.formatNumber(char.observation2), xPos, dataY, colWidths.obs2, rowHeight, false);
      xPos += colWidths.obs2;

      this.drawCell(this.formatNumber(char.observation3), xPos, dataY, colWidths.obs3, rowHeight, false);
      xPos += colWidths.obs3;

      this.drawCell(this.formatNumber(char.observation4), xPos, dataY, colWidths.obs4, rowHeight, false);
      xPos += colWidths.obs4;

      this.drawCell(this.formatNumber(char.observation5), xPos, dataY, colWidths.obs5, rowHeight, false);
      xPos += colWidths.obs5;

      // Remark (OK/NOT_OK)
      const remarkText = char.evaluationStatus === 'OK' ? 'OK' : 
                        char.evaluationStatus === 'NOT_OK' ? 'NOT OK' : '-';
      this.drawCell(remarkText, xPos, dataY, colWidths.remark, rowHeight, false);

      this.currentY += rowHeight;
    }

    this.currentY += 10;
  }

  /**
   * Draw table cell
   */
  private drawCell(text: string, x: number, y: number, width: number, height: number, isHeader: boolean) {
    // Draw border
    this.doc
      .rect(x, y, width, height)
      .lineWidth(0.5)
      .stroke();

    // Fill header background
    if (isHeader) {
      this.doc
        .rect(x, y, width, height)
        .fillAndStroke('#E8E8E8', '#000000');
    }

    // Draw text
    const textY = y + (height - 10) / 2;
    this.doc
      .fillColor('#000000')
      .text(text, x + 3, textY, {
        width: width - 6,
        height: height,
        align: 'center',
        ellipsis: true
      });
  }

  /**
   * Draw footer with signatures
   */
  private drawFooter(data: LirReportData) {
    const footerY = this.pageHeight - 120;
    this.currentY = Math.max(this.currentY + 20, footerY);

    // Signature section
    const leftX = this.margin;
    const rightX = this.pageWidth / 2 + 30;
    const lineY = this.currentY + 40;

    this.doc.fontSize(10).font('Helvetica-Bold');

    // Inspector signature
    this.doc.text('Inspector:', leftX, this.currentY);
    this.doc
      .moveTo(leftX, lineY)
      .lineTo(leftX + 180, lineY)
      .stroke();
    this.doc.fontSize(9).font('Helvetica');
    this.doc.text(data.inspectorName || '-', leftX, lineY + 5);

    // Engineer signature
    this.doc.fontSize(10).font('Helvetica-Bold');
    this.doc.text('Engineer:', rightX, this.currentY);
    this.doc
      .moveTo(rightX, lineY)
      .lineTo(rightX + 180, lineY)
      .stroke();
    this.doc.fontSize(9).font('Helvetica');
    this.doc.text(data.engineerName || '-', rightX, lineY + 5);

    // Report generation timestamp
    this.doc
      .fontSize(8)
      .font('Helvetica')
      .fillColor('#666666')
      .text(
        `Report generated on ${this.formatDateTime(new Date())}`,
        this.margin,
        this.pageHeight - 30,
        {
          width: this.pageWidth - 2 * this.margin,
          align: 'center'
        }
      );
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
  private formatNumber(value: number | null | undefined): string {
    if (value === null || value === undefined) {
      return '-';
    }
    return value.toFixed(2);
  }
}
