/**
 * SKS LIR (Layout Inspection Report) Template Configuration
 * 
 * This module provides official workbook template configuration for
 * generating standardized SKS inspection reports.
 */

export interface SksLirTemplateConfig {
  templateName: string;
  version: string;
  enabled: boolean;
  templatePath?: string;
  worksheetName: string;
  headerRows: number;
  dataStartRow: number;
  columnMapping: {
    sequence: string;
    characteristicNumber: string;
    characteristicName: string;
    specification: string;
    upperTolerance: string;
    lowerTolerance: string;
    unit: string;
    measurementMethod: string;
    actualValue: string;
    deviation: string;
    status: string;
    remarks: string;
  };
  metadata: {
    reportNumberCell: string;
    dateCell: string;
    inspectorCell: string;
    partNumberCell: string;
    partNameCell: string;
    revisionCell: string;
    batchNumberCell: string;
  };
}

/**
 * Default template configuration
 * This can be overridden via environment variables or database settings
 */
export const defaultSksLirTemplate: SksLirTemplateConfig = {
  templateName: 'SKS-LIR-Standard-v1.0',
  version: '1.0.0',
  enabled: true,
  worksheetName: 'Inspection Report',
  headerRows: 5,
  dataStartRow: 6,
  
  // Excel column mappings (A, B, C, etc.)
  columnMapping: {
    sequence: 'A',           // Item #
    characteristicNumber: 'B',  // Char No.
    characteristicName: 'C',    // Characteristic
    specification: 'D',         // Nominal
    upperTolerance: 'E',        // +Tol
    lowerTolerance: 'F',        // -Tol
    unit: 'G',                  // Unit
    measurementMethod: 'H',     // Method
    actualValue: 'I',           // Measured Value
    deviation: 'J',             // Deviation
    status: 'K',                // Status (PASS/FAIL)
    remarks: 'L'                // Remarks/Notes
  },
  
  // Header metadata cell locations
  metadata: {
    reportNumberCell: 'B1',
    dateCell: 'B2',
    inspectorCell: 'B3',
    partNumberCell: 'F1',
    partNameCell: 'F2',
    revisionCell: 'F3',
    batchNumberCell: 'F4'
  }
};

/**
 * Template status checker
 */
export function isTemplateConfigured(): boolean {
  // Check if template is enabled and properly configured
  return defaultSksLirTemplate.enabled && 
         defaultSksLirTemplate.worksheetName.length > 0;
}

/**
 * Get template configuration
 * Can be extended to load from database or environment
 */
export function getTemplateConfig(): SksLirTemplateConfig {
  return defaultSksLirTemplate;
}

/**
 * Validate template configuration
 */
export function validateTemplateConfig(config: SksLirTemplateConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!config.templateName) {
    errors.push('Template name is required');
  }
  
  if (!config.version) {
    errors.push('Template version is required');
  }
  
  if (!config.worksheetName) {
    errors.push('Worksheet name is required');
  }
  
  if (config.headerRows < 0) {
    errors.push('Header rows must be non-negative');
  }
  
  if (config.dataStartRow <= config.headerRows) {
    errors.push('Data start row must be after header rows');
  }
  
  // Validate column mappings are not empty
  const requiredColumns = ['sequence', 'characteristicName', 'actualValue', 'status'];
  for (const col of requiredColumns) {
    if (!config.columnMapping[col as keyof typeof config.columnMapping]) {
      errors.push(`Column mapping for '${col}' is required`);
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Template configuration options for different report types
 */
export const templateVariants = {
  standard: defaultSksLirTemplate,
  
  detailed: {
    ...defaultSksLirTemplate,
    templateName: 'SKS-LIR-Detailed-v1.0',
    worksheetName: 'Detailed Inspection Report',
    columnMapping: {
      ...defaultSksLirTemplate.columnMapping,
      inspectionType: 'M',
      sampleSize: 'N',
      instrumentUsed: 'O'
    }
  } as SksLirTemplateConfig,
  
  summary: {
    ...defaultSksLirTemplate,
    templateName: 'SKS-LIR-Summary-v1.0',
    worksheetName: 'Summary Report',
    headerRows: 3,
    dataStartRow: 4,
    columnMapping: {
      sequence: 'A',
      characteristicName: 'B',
      actualValue: 'C',
      status: 'D',
      remarks: 'E'
    } as typeof defaultSksLirTemplate.columnMapping
  } as SksLirTemplateConfig
};

/**
 * Get template by name
 */
export function getTemplateByName(name: keyof typeof templateVariants): SksLirTemplateConfig {
  return templateVariants[name] || defaultSksLirTemplate;
}
