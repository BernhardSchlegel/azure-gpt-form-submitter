import { SubmissionRecord, FieldValue, ValidationResult, FormFieldDefinition } from '../types';
import { parse } from 'csv-parse/sync';
import * as fs from 'fs';

/**
 * InputParser handles parsing and validation of input data from CLI arguments and CSV files
 * Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 2.4, 8.2
 */
export class InputParser {
  private formFieldDefinitions: FormFieldDefinition[];

  constructor(formFieldDefinitions: FormFieldDefinition[]) {
    this.formFieldDefinitions = formFieldDefinitions;
  }

  /**
   * Parse CLI arguments into a SubmissionRecord
   * Arguments should be in the format: --fieldName value
   * Requirements: 1.1, 1.2, 1.3, 8.2
   * 
   * @param args - Command-line arguments (typically process.argv.slice(2))
   * @returns SubmissionRecord with parsed field values
   * @throws Error if required fields are missing or validation fails
   */
  parseCliArgs(args: string[]): SubmissionRecord {
    const fields = new Map<string, FieldValue>();

    // Parse arguments in --key value format
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      
      // Check if this is a flag (starts with --)
      if (arg.startsWith('--')) {
        const fieldName = arg.substring(2);
        
        // Get the value (next argument)
        if (i + 1 >= args.length || args[i + 1].startsWith('--')) {
          throw new Error(`Missing value for parameter: ${fieldName}`);
        }
        
        const value = args[i + 1];
        i++; // Skip the value in next iteration
        
        // Find the field definition
        const fieldDef = this.formFieldDefinitions.find(
          def => def.name === fieldName || def.identifier === fieldName
        );
        
        if (!fieldDef) {
          throw new Error(`Unknown field: ${fieldName}`);
        }
        
        // Create FieldValue
        const fieldValue: FieldValue = {
          name: fieldDef.name,
          value: value,
          type: this.mapFieldTypeToFieldValueType(fieldDef.type),
        };
        
        fields.set(fieldDef.name, fieldValue);
      }
    }

    // Create submission record
    const record: SubmissionRecord = {
      fields,
      metadata: {
        source: 'cli',
      },
    };

    // Validate the record
    const validationResult = this.validateRecord(record);
    if (!validationResult.isValid) {
      const errors: string[] = [];
      
      if (validationResult.missingFields.length > 0) {
        errors.push(`Missing required parameters: ${validationResult.missingFields.join(', ')}`);
      }
      
      if (validationResult.invalidFields.length > 0) {
        validationResult.invalidFields.forEach(invalid => {
          errors.push(`${invalid.field}: ${invalid.reason}`);
        });
      }
      
      throw new Error(errors.join('\n'));
    }

    return record;
  }

  /**
   * Parse CSV file into an array of SubmissionRecords
   * Requirements: 2.1, 2.2, 2.3, 2.4
   * 
   * @param filePath - Path to the CSV file
   * @returns Array of SubmissionRecords, one for each data row
   * @throws Error if file is malformed, unreadable, or has invalid headers
   */
  parseCsvFile(filePath: string): SubmissionRecord[] {
    let fileContent: string;
    
    // Read the CSV file
    try {
      fileContent = fs.readFileSync(filePath, 'utf-8');
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to read CSV file: ${error.message}`);
      }
      throw new Error('Failed to read CSV file: Unknown error');
    }

    // Parse CSV content
    let records: any[];
    try {
      records = parse(fileContent, {
        columns: true, // Use first row as header
        skip_empty_lines: true,
        trim: true,
        relax_quotes: true, // Allow quotes in unquoted fields
        relax_column_count: false, // Strict column count validation
      });
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Malformed CSV file: ${error.message}`);
      }
      throw new Error('Malformed CSV file: Unable to parse');
    }

    // Validate that we have at least one record
    if (records.length === 0) {
      throw new Error('CSV file contains no data rows');
    }

    // Get headers from the first record
    const headers = Object.keys(records[0]);
    
    // Validate headers match form field identifiers
    this.validateCsvHeaders(headers);

    // Convert each CSV row to a SubmissionRecord
    const submissionRecords: SubmissionRecord[] = [];
    
    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      const fields = new Map<string, FieldValue>();

      // Map each column to a field
      // List of allowed metadata columns that are not form fields
      const allowedMetadataColumns = ['confirmationId', 'name', 'notes', 'id'];
      
      for (const header of headers) {
        const value = row[header] || ''; // Empty string for missing values
        
        // Skip metadata columns - they're not form fields
        if (allowedMetadataColumns.includes(header)) {
          continue;
        }
        
        // Find the field definition by name or identifier
        const fieldDef = this.formFieldDefinitions.find(
          def => def.name === header || def.identifier === header
        );

        if (fieldDef) {
          const fieldValue: FieldValue = {
            name: fieldDef.name,
            value: value,
            type: this.mapFieldTypeToFieldValueType(fieldDef.type),
          };
          
          fields.set(fieldDef.name, fieldValue);
        }
      }

      // Create submission record with row metadata
      const record: SubmissionRecord = {
        fields,
        metadata: {
          source: 'csv',
          rowNumber: i + 2, // +2 because: +1 for 1-based indexing, +1 for header row
          confirmationId: row['confirmationId'] || undefined, // Store existing confirmationId if present
        },
      };

      // Validate the record
      const validationResult = this.validateRecord(record);
      if (!validationResult.isValid) {
        const errors: string[] = [`Row ${record.metadata?.rowNumber}: Validation failed`];
        
        if (validationResult.missingFields.length > 0) {
          errors.push(`  Missing required fields: ${validationResult.missingFields.join(', ')}`);
        }
        
        if (validationResult.invalidFields.length > 0) {
          validationResult.invalidFields.forEach(invalid => {
            errors.push(`  ${invalid.field}: ${invalid.reason}`);
          });
        }
        
        throw new Error(errors.join('\n'));
      }

      submissionRecords.push(record);
    }

    return submissionRecords;
  }

  /**
   * Validate that CSV headers match form field identifiers
   * Requirements: 2.2
   * 
   * @param headers - Array of column headers from CSV file
   * @throws Error if headers don't match expected form fields
   */
  private validateCsvHeaders(headers: string[]): void {
    // Check that all required fields are present in headers
    const missingRequiredFields: string[] = [];
    
    for (const fieldDef of this.formFieldDefinitions) {
      if (fieldDef.required) {
        const hasField = headers.some(
          header => header === fieldDef.name || header === fieldDef.identifier
        );
        
        if (!hasField) {
          missingRequiredFields.push(fieldDef.name);
        }
      }
    }

    if (missingRequiredFields.length > 0) {
      throw new Error(
        `CSV header validation failed: Missing required columns: ${missingRequiredFields.join(', ')}`
      );
    }

    // Check for unknown headers (optional warning, but we'll be strict)
    const unknownHeaders: string[] = [];
    
    // List of allowed metadata columns that are not form fields
    const allowedMetadataColumns = ['confirmationId', 'name', 'notes', 'id'];
    
    for (const header of headers) {
      // Skip allowed metadata columns
      if (allowedMetadataColumns.includes(header)) {
        continue;
      }
      
      const isKnown = this.formFieldDefinitions.some(
        def => def.name === header || def.identifier === header
      );
      
      if (!isKnown) {
        unknownHeaders.push(header);
      }
    }

    if (unknownHeaders.length > 0) {
      throw new Error(
        `CSV header validation failed: Unknown columns: ${unknownHeaders.join(', ')}`
      );
    }
  }

  /**
   * Validate a submission record with type coercion
   * Requirements: 1.2, 8.2, 8.3
   * 
   * @param record - The submission record to validate
   * @returns ValidationResult with validation status and errors
   */
  validateRecord(record: SubmissionRecord): ValidationResult {
    const missingFields: string[] = [];
    const invalidFields: Array<{ field: string; reason: string }> = [];

    // Check for required fields
    for (const fieldDef of this.formFieldDefinitions) {
      if (fieldDef.required) {
        const fieldValue = record.fields.get(fieldDef.name);
        
        if (!fieldValue || fieldValue.value.trim() === '') {
          missingFields.push(fieldDef.name);
        }
      }
    }

    // Validate and coerce field values
    for (const [fieldName, fieldValue] of record.fields.entries()) {
      const fieldDef = this.formFieldDefinitions.find(def => def.name === fieldName);
      
      if (!fieldDef) {
        invalidFields.push({
          field: fieldName,
          reason: 'Unknown field',
        });
        continue;
      }

      // Attempt type coercion before validation (Requirement 8.3)
      const coercionResult = this.coerceFieldValue(fieldValue.value, fieldDef.type);
      if (coercionResult.coerced) {
        // Update the field value with the coerced value
        fieldValue.value = coercionResult.value;
      }

      // Validate against validation rules if present
      if (fieldDef.validation) {
        const validation = fieldDef.validation;
        
        // Check pattern
        if (validation.pattern && !validation.pattern.test(fieldValue.value)) {
          invalidFields.push({
            field: fieldName,
            reason: `Value does not match required pattern`,
          });
        }
        
        // Check min length
        if (validation.minLength !== undefined && fieldValue.value.length < validation.minLength) {
          invalidFields.push({
            field: fieldName,
            reason: `Value must be at least ${validation.minLength} characters`,
          });
        }
        
        // Check max length
        if (validation.maxLength !== undefined && fieldValue.value.length > validation.maxLength) {
          invalidFields.push({
            field: fieldName,
            reason: `Value must be at most ${validation.maxLength} characters`,
          });
        }
        
        // Check allowed values (case-insensitive matching with coercion)
        if (validation.allowedValues) {
          const lowerValue = fieldValue.value.toLowerCase();
          const matchedValue = validation.allowedValues.find(
            allowed => allowed.toLowerCase() === lowerValue
          );
          
          if (matchedValue) {
            // Coerce to the correct case
            fieldValue.value = matchedValue;
          } else {
            invalidFields.push({
              field: fieldName,
              reason: `Value must be one of: ${validation.allowedValues.join(', ')}`,
            });
          }
        }
      }

      // Validate data type after coercion
      const typeValidation = this.validateFieldType(fieldValue.value, fieldDef.type);
      if (!typeValidation.valid) {
        invalidFields.push({
          field: fieldName,
          reason: typeValidation.reason || 'Invalid data type',
        });
      }
    }

    return {
      isValid: missingFields.length === 0 && invalidFields.length === 0,
      missingFields,
      invalidFields,
    };
  }

  /**
   * Attempt to coerce a field value to the expected type
   * Requirements: 8.3
   * 
   * @param value - The original value
   * @param type - The expected field type
   * @returns Object with coerced value and whether coercion occurred
   */
  private coerceFieldValue(value: string, type: string): { value: string; coerced: boolean } {
    // Trim whitespace from all values
    let coercedValue = value.trim();
    let wasCoerced = coercedValue !== value;

    switch (type) {
      case 'email':
        // Convert email to lowercase (common convention)
        const lowerEmail = coercedValue.toLowerCase();
        if (lowerEmail !== coercedValue) {
          coercedValue = lowerEmail;
          wasCoerced = true;
        }
        break;

      case 'date':
        // Try to parse and normalize date format to ISO 8601
        const parsedDate = new Date(coercedValue);
        if (!isNaN(parsedDate.getTime())) {
          const isoDate = parsedDate.toISOString().split('T')[0]; // YYYY-MM-DD format
          if (isoDate !== coercedValue) {
            coercedValue = isoDate;
            wasCoerced = true;
          }
        }
        break;

      case 'checkbox':
        // Coerce boolean-like values to 'true' or 'false'
        const lowerValue = coercedValue.toLowerCase();
        if (['yes', 'y', '1', 'true', 'on'].includes(lowerValue)) {
          coercedValue = 'true';
          wasCoerced = true;
        } else if (['no', 'n', '0', 'false', 'off', ''].includes(lowerValue)) {
          coercedValue = 'false';
          wasCoerced = true;
        }
        break;

      // For text, textarea, dropdown, radio - only trim whitespace (already done)
      case 'text':
      case 'textarea':
      case 'dropdown':
      case 'radio':
        break;
    }

    return {
      value: coercedValue,
      coerced: wasCoerced,
    };
  }

  /**
   * Validate that a value matches the expected field type
   * Requirements: 8.2
   */
  private validateFieldType(value: string, type: string): { valid: boolean; reason?: string } {
    switch (type) {
      case 'email':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          return { valid: false, reason: 'Invalid email format' };
        }
        break;
      
      case 'date':
        const date = new Date(value);
        if (isNaN(date.getTime())) {
          return { valid: false, reason: 'Invalid date format' };
        }
        break;
      
      // text, textarea, dropdown, radio, checkbox accept any string value
      case 'text':
      case 'textarea':
      case 'dropdown':
      case 'radio':
      case 'checkbox':
        break;
      
      default:
        return { valid: false, reason: `Unknown field type: ${type}` };
    }
    
    return { valid: true };
  }

  /**
   * Map FieldType to FieldValue type
   * FieldValue only supports a subset of field types
   */
  private mapFieldTypeToFieldValueType(type: string): 'text' | 'dropdown' | 'radio' | 'checkbox' {
    switch (type) {
      case 'dropdown':
        return 'dropdown';
      case 'radio':
        return 'radio';
      case 'checkbox':
        return 'checkbox';
      case 'text':
      case 'email':
      case 'textarea':
      case 'date':
      default:
        return 'text';
    }
  }
}
