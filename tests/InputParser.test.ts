import { InputParser } from '../src/components/InputParser';
import { FormFieldDefinition } from '../src/types';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('InputParser', () => {
  let parser: InputParser;
  let fieldDefinitions: FormFieldDefinition[];

    beforeEach(() => {
    // Define sample form fields for testing
    fieldDefinitions = [
      {
        identifier: 'company-name',
        name: 'companyName',
        type: 'text',
        required: true,
        validation: {
          minLength: 2,
          maxLength: 100,
        },
      },
      {
        identifier: 'email',
        name: 'email',
        type: 'email',
        required: true,
      },
      {
        identifier: 'use-case',
        name: 'useCase',
        type: 'dropdown',
        required: true,
        validation: {
          allowedValues: ['research', 'production', 'testing'],
        },
      },
      {
        identifier: 'description',
        name: 'description',
        type: 'textarea',
        required: false,
      },
      {
        identifier: 'start-date',
        name: 'startDate',
        type: 'date',
        required: false,
      },
      {
        identifier: 'agree-terms',
        name: 'agreeTerms',
        type: 'checkbox',
        required: false,
      },
    ];

    parser = new InputParser(fieldDefinitions);
  });

  describe('parseCliArgs', () => {
    it('should parse valid CLI arguments into a SubmissionRecord', () => {
      const args = [
        '--companyName', 'Acme Corp',
        '--email', 'test@example.com',
        '--useCase', 'research',
      ];

      const record = parser.parseCliArgs(args);

      expect(record.fields.size).toBe(3);
      expect(record.fields.get('companyName')?.value).toBe('Acme Corp');
      expect(record.fields.get('email')?.value).toBe('test@example.com');
      expect(record.fields.get('useCase')?.value).toBe('research');
      expect(record.metadata?.source).toBe('cli');
    });

    it('should throw error when required field is missing', () => {
      const args = [
        '--companyName', 'Acme Corp',
        // Missing email and useCase
      ];

      expect(() => parser.parseCliArgs(args)).toThrow('Missing required parameters');
    });

    it('should throw error when field value is missing', () => {
      const args = [
        '--companyName', 'Acme Corp',
        '--email', // Missing value
      ];

      expect(() => parser.parseCliArgs(args)).toThrow('Missing value for parameter: email');
    });

    it('should throw error for unknown field', () => {
      const args = [
        '--unknownField', 'value',
      ];

      expect(() => parser.parseCliArgs(args)).toThrow('Unknown field: unknownField');
    });

    it('should validate email format', () => {
      const args = [
        '--companyName', 'Acme Corp',
        '--email', 'invalid-email',
        '--useCase', 'research',
      ];

      expect(() => parser.parseCliArgs(args)).toThrow('Invalid email format');
    });

    it('should validate allowed values for dropdown', () => {
      const args = [
        '--companyName', 'Acme Corp',
        '--email', 'test@example.com',
        '--useCase', 'invalid-option',
      ];

      expect(() => parser.parseCliArgs(args)).toThrow('Value must be one of: research, production, testing');
    });

    it('should validate minimum length', () => {
      const args = [
        '--companyName', 'A', // Too short
        '--email', 'test@example.com',
        '--useCase', 'research',
      ];

      expect(() => parser.parseCliArgs(args)).toThrow('Value must be at least 2 characters');
    });

    it('should accept optional fields when not provided', () => {
      const args = [
        '--companyName', 'Acme Corp',
        '--email', 'test@example.com',
        '--useCase', 'research',
        // description is optional, not provided
      ];

      const record = parser.parseCliArgs(args);
      expect(record.fields.size).toBe(3);
      expect(record.fields.has('description')).toBe(false);
    });

    it('should include optional fields when provided', () => {
      const args = [
        '--companyName', 'Acme Corp',
        '--email', 'test@example.com',
        '--useCase', 'research',
        '--description', 'This is a test description',
      ];

      const record = parser.parseCliArgs(args);
      expect(record.fields.size).toBe(4);
      expect(record.fields.get('description')?.value).toBe('This is a test description');
    });
  });

  describe('validateRecord', () => {
    it('should return valid for a complete record', () => {
      const record = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: 'research', type: 'dropdown' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result = parser.validateRecord(record);

      expect(result.isValid).toBe(true);
      expect(result.missingFields).toHaveLength(0);
      expect(result.invalidFields).toHaveLength(0);
    });

    it('should detect missing required fields', () => {
      const record = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result = parser.validateRecord(record);

      expect(result.isValid).toBe(false);
      expect(result.missingFields).toContain('email');
      expect(result.missingFields).toContain('useCase');
    });

    it('should detect invalid field values', () => {
      const record = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
          ['email', { name: 'email', value: 'invalid-email', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: 'research', type: 'dropdown' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result = parser.validateRecord(record);

      expect(result.isValid).toBe(false);
      expect(result.invalidFields).toHaveLength(1);
      expect(result.invalidFields[0].field).toBe('email');
      expect(result.invalidFields[0].reason).toBe('Invalid email format');
    });

    it('should coerce email to lowercase', () => {
      const record = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
          ['email', { name: 'email', value: 'Test@Example.COM', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: 'research', type: 'dropdown' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result = parser.validateRecord(record);

      expect(result.isValid).toBe(true);
      expect(record.fields.get('email')?.value).toBe('test@example.com');
    });

    it('should coerce dropdown values to correct case', () => {
      const record = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: 'RESEARCH', type: 'dropdown' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result = parser.validateRecord(record);

      expect(result.isValid).toBe(true);
      expect(record.fields.get('useCase')?.value).toBe('research');
    });

    it('should trim whitespace from values', () => {
      const record = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: '  Acme Corp  ', type: 'text' as const }],
          ['email', { name: 'email', value: '  test@example.com  ', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: '  research  ', type: 'dropdown' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result = parser.validateRecord(record);

      expect(result.isValid).toBe(true);
      expect(record.fields.get('companyName')?.value).toBe('Acme Corp');
      expect(record.fields.get('email')?.value).toBe('test@example.com');
      expect(record.fields.get('useCase')?.value).toBe('research');
    });

    it('should coerce date to ISO format', () => {
      const record = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: 'research', type: 'dropdown' as const }],
          ['startDate', { name: 'startDate', value: '12/31/2023', type: 'text' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result = parser.validateRecord(record);

      expect(result.isValid).toBe(true);
      // Date should be coerced to ISO format (YYYY-MM-DD)
      expect(record.fields.get('startDate')?.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('should coerce checkbox boolean-like values', () => {
      // Test 'yes' -> 'true'
      const record1 = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: 'research', type: 'dropdown' as const }],
          ['agreeTerms', { name: 'agreeTerms', value: 'yes', type: 'checkbox' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result1 = parser.validateRecord(record1);
      expect(result1.isValid).toBe(true);
      expect(record1.fields.get('agreeTerms')?.value).toBe('true');

      // Test '1' -> 'true'
      const record2 = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: 'research', type: 'dropdown' as const }],
          ['agreeTerms', { name: 'agreeTerms', value: '1', type: 'checkbox' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result2 = parser.validateRecord(record2);
      expect(result2.isValid).toBe(true);
      expect(record2.fields.get('agreeTerms')?.value).toBe('true');

      // Test 'no' -> 'false'
      const record3 = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: 'research', type: 'dropdown' as const }],
          ['agreeTerms', { name: 'agreeTerms', value: 'no', type: 'checkbox' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result3 = parser.validateRecord(record3);
      expect(result3.isValid).toBe(true);
      expect(record3.fields.get('agreeTerms')?.value).toBe('false');

      // Test '0' -> 'false'
      const record4 = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: 'research', type: 'dropdown' as const }],
          ['agreeTerms', { name: 'agreeTerms', value: '0', type: 'checkbox' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result4 = parser.validateRecord(record4);
      expect(result4.isValid).toBe(true);
      expect(record4.fields.get('agreeTerms')?.value).toBe('false');
    });

    it('should reject invalid date format', () => {
      const record = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' as const }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' as const }],
          ['useCase', { name: 'useCase', value: 'research', type: 'dropdown' as const }],
          ['startDate', { name: 'startDate', value: 'not-a-date', type: 'text' as const }],
        ]),
        metadata: { source: 'cli' as const },
      };

      const result = parser.validateRecord(record);

      expect(result.isValid).toBe(false);
      expect(result.invalidFields).toHaveLength(1);
      expect(result.invalidFields[0].field).toBe('startDate');
      expect(result.invalidFields[0].reason).toBe('Invalid date format');
    });
  });

  describe('parseCsvFile', () => {
    let tempDir: string;

    beforeEach(() => {
      // Create a temporary directory for test CSV files
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'csv-test-'));
    });

    afterEach(() => {
      // Clean up temporary directory
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
      }
    });

    const createCsvFile = (filename: string, content: string): string => {
      const filePath = path.join(tempDir, filename);
      fs.writeFileSync(filePath, content, 'utf-8');
      return filePath;
    };

    it('should parse valid CSV file with all required fields', () => {
      const csvContent = `companyName,email,useCase
Acme Corp,test@example.com,research
Tech Inc,info@tech.com,production`;

      const filePath = createCsvFile('valid.csv', csvContent);
      const records = parser.parseCsvFile(filePath);

      expect(records).toHaveLength(2);
      
      // First record
      expect(records[0].fields.get('companyName')?.value).toBe('Acme Corp');
      expect(records[0].fields.get('email')?.value).toBe('test@example.com');
      expect(records[0].fields.get('useCase')?.value).toBe('research');
      expect(records[0].metadata?.source).toBe('csv');
      expect(records[0].metadata?.rowNumber).toBe(2);

      // Second record
      expect(records[1].fields.get('companyName')?.value).toBe('Tech Inc');
      expect(records[1].fields.get('email')?.value).toBe('info@tech.com');
      expect(records[1].fields.get('useCase')?.value).toBe('production');
      expect(records[1].metadata?.rowNumber).toBe(3);
    });

    it('should parse CSV with optional fields', () => {
      const csvContent = `companyName,email,useCase,description
Acme Corp,test@example.com,research,Testing the system
Tech Inc,info@tech.com,production,`;

      const filePath = createCsvFile('with-optional.csv', csvContent);
      const records = parser.parseCsvFile(filePath);

      expect(records).toHaveLength(2);
      expect(records[0].fields.get('description')?.value).toBe('Testing the system');
      expect(records[1].fields.get('description')?.value).toBe('');
    });

    it('should handle quoted values with commas', () => {
      const csvContent = `companyName,email,useCase,description
"Acme Corp, LLC",test@example.com,research,"Testing, with commas"`;

      const filePath = createCsvFile('quoted.csv', csvContent);
      const records = parser.parseCsvFile(filePath);

      expect(records).toHaveLength(1);
      expect(records[0].fields.get('companyName')?.value).toBe('Acme Corp, LLC');
      expect(records[0].fields.get('description')?.value).toBe('Testing, with commas');
    });

    it('should throw error for non-existent file', () => {
      const filePath = path.join(tempDir, 'nonexistent.csv');
      
      expect(() => parser.parseCsvFile(filePath)).toThrow('Failed to read CSV file');
    });

    it('should throw error for malformed CSV', () => {
      const csvContent = `companyName,email,useCase
Acme Corp,test@example.com,research,extra-column-value
Tech Inc,info@tech.com`; // Missing column

      const filePath = createCsvFile('malformed.csv', csvContent);
      
      expect(() => parser.parseCsvFile(filePath)).toThrow('Malformed CSV file');
    });

    it('should throw error for empty CSV file', () => {
      const csvContent = `companyName,email,useCase`;

      const filePath = createCsvFile('empty.csv', csvContent);
      
      expect(() => parser.parseCsvFile(filePath)).toThrow('CSV file contains no data rows');
    });

    it('should throw error when required header is missing', () => {
      const csvContent = `companyName,email
Acme Corp,test@example.com`;

      const filePath = createCsvFile('missing-header.csv', csvContent);
      
      expect(() => parser.parseCsvFile(filePath)).toThrow('Missing required columns: useCase');
    });

    it('should throw error for unknown headers', () => {
      const csvContent = `companyName,email,useCase,unknownField
Acme Corp,test@example.com,research,value`;

      const filePath = createCsvFile('unknown-header.csv', csvContent);
      
      expect(() => parser.parseCsvFile(filePath)).toThrow('Unknown columns: unknownField');
    });

    it('should throw error when row has missing required field value', () => {
      const csvContent = `companyName,email,useCase
Acme Corp,,research`;

      const filePath = createCsvFile('missing-value.csv', csvContent);
      
      expect(() => parser.parseCsvFile(filePath)).toThrow('Row 2: Validation failed');
      expect(() => parser.parseCsvFile(filePath)).toThrow('Missing required fields: email');
    });

    it('should throw error when row has invalid email', () => {
      const csvContent = `companyName,email,useCase
Acme Corp,invalid-email,research`;

      const filePath = createCsvFile('invalid-email.csv', csvContent);
      
      expect(() => parser.parseCsvFile(filePath)).toThrow('Row 2: Validation failed');
      expect(() => parser.parseCsvFile(filePath)).toThrow('email: Invalid email format');
    });

    it('should throw error when row has invalid dropdown value', () => {
      const csvContent = `companyName,email,useCase
Acme Corp,test@example.com,invalid-option`;

      const filePath = createCsvFile('invalid-dropdown.csv', csvContent);
      
      expect(() => parser.parseCsvFile(filePath)).toThrow('Row 2: Validation failed');
      expect(() => parser.parseCsvFile(filePath)).toThrow('Value must be one of: research, production, testing');
    });

    it('should throw error when row has value too short', () => {
      const csvContent = `companyName,email,useCase
A,test@example.com,research`;

      const filePath = createCsvFile('too-short.csv', csvContent);
      
      expect(() => parser.parseCsvFile(filePath)).toThrow('Row 2: Validation failed');
      expect(() => parser.parseCsvFile(filePath)).toThrow('Value must be at least 2 characters');
    });

    it('should handle multiple valid rows', () => {
      const csvContent = `companyName,email,useCase
Acme Corp,test1@example.com,research
Tech Inc,test2@example.com,production
Data Co,test3@example.com,testing`;

      const filePath = createCsvFile('multiple-rows.csv', csvContent);
      const records = parser.parseCsvFile(filePath);

      expect(records).toHaveLength(3);
      expect(records[0].metadata?.rowNumber).toBe(2);
      expect(records[1].metadata?.rowNumber).toBe(3);
      expect(records[2].metadata?.rowNumber).toBe(4);
    });

    it('should trim whitespace from values', () => {
      const csvContent = `companyName,email,useCase
  Acme Corp  ,  test@example.com  ,  research  `;

      const filePath = createCsvFile('whitespace.csv', csvContent);
      const records = parser.parseCsvFile(filePath);

      expect(records).toHaveLength(1);
      expect(records[0].fields.get('companyName')?.value).toBe('Acme Corp');
      expect(records[0].fields.get('email')?.value).toBe('test@example.com');
      expect(records[0].fields.get('useCase')?.value).toBe('research');
    });
  });
});
