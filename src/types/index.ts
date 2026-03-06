// Type definitions for the application

// ============================================================================
// Submission and Field Types
// ============================================================================

/**
 * Represents a single form submission record with field data and metadata
 * Requirements: 1.1, 2.4
 */
export interface SubmissionRecord {
  fields: Map<string, FieldValue>;
  metadata?: {
    rowNumber?: number;
    source: 'cli' | 'csv';
    confirmationId?: string; // Existing confirmation ID from previous submission
  };
}

/**
 * Represents a single form field with its value and type
 * Requirements: 1.1, 8.2
 */
export interface FieldValue {
  name: string;
  value: string;
  type: 'text' | 'dropdown' | 'radio' | 'checkbox';
}

/**
 * Result of validating a submission record
 * Requirements: 1.1, 2.4
 */
export interface ValidationResult {
  isValid: boolean;
  missingFields: string[];
  invalidFields: Array<{ field: string; reason: string }>;
}

// ============================================================================
// Submission Result Types
// ============================================================================

/**
 * Result of a form submission attempt
 * Requirements: 4.1, 8.2
 */
export interface SubmissionResult {
  success: boolean;
  timestamp: Date;
  confirmationId?: string;
  error?: {
    message: string;
    code: string;
    field?: string;
  };
  retryCount: number;
}

/**
 * Stored result record persisted to JSON file
 * Requirements: 4.1
 */
export interface StoredResult {
  id: string;
  timestamp: string;
  inputData: Record<string, any>;
  outcome: {
    success: boolean;
    confirmationId?: string;
    error?: string;
  };
  metadata: {
    retryCount: number;
    duration: number;
  };
}

/**
 * Complete result record with all metadata
 * Requirements: 4.1
 */
export interface ResultRecord {
  id: string;
  timestamp: string;
  inputData: {
    [fieldName: string]: any;
  };
  outcome: {
    success: boolean;
    confirmationId?: string;
    statusCode?: number;
    error?: {
      message: string;
      code: string;
      field?: string;
    };
  };
  metadata: {
    retryCount: number;
    duration: number;
    source: 'cli' | 'csv';
    rowNumber?: number;
  };
}

// ============================================================================
// Form Field Definition Types
// ============================================================================

/**
 * Supported form field types
 * Requirements: 8.2
 */
export type FieldType =
  | 'text'
  | 'email'
  | 'textarea'
  | 'dropdown'
  | 'radio'
  | 'checkbox'
  | 'date';

/**
 * Validation rules for form fields
 * Requirements: 8.2
 */
export interface ValidationRule {
  pattern?: RegExp;
  minLength?: number;
  maxLength?: number;
  allowedValues?: string[];
}

/**
 * Definition of a form field with validation rules
 * Requirements: 8.2
 */
export interface FormFieldDefinition {
  identifier: string;
  name: string;
  type: FieldType;
  required: boolean;
  validation?: ValidationRule;
}

// ============================================================================
// Configuration Types
// ============================================================================

/**
 * Application configuration with all settings
 * Requirements: 10.1
 */
export interface Config {
  formUrl: string;
  timeouts: {
    pageLoad: number;
    submission: number;
    fieldInteraction: number;
  };
  outputDirectory: string;
  browserOptions: {
    headless: boolean;
    slowMo: number;
    viewport: { width: number; height: number };
  };
  retryPolicy: {
    maxRetries: number;
    retryDelay: number;
  };
  logging: {
    level: 'debug' | 'info' | 'warn' | 'error';
    logFile: string;
  };
  pauseAfterSubmit?: number; // Milliseconds to pause after submitting (for visual verification)
}
