# Design Document: Azure OpenAI Form Automation CLI Tool

## Overview

The Azure OpenAI Form Automation CLI Tool is a command-line application that automates the submission of applications to the Azure OpenAI Services Limited Access Application form. The tool addresses the challenge of submitting multiple applications efficiently by providing two input modes: individual CLI parameters for single submissions and CSV file processing for batch operations.

The form being automated is a dynamic JavaScript-based Microsoft Dynamics 365 Customer Voice form that requires browser automation to interact with properly. The tool uses headless browser automation (Playwright or Puppeteer) to navigate the form, populate fields, submit data, and capture results.

Key capabilities:
- Single submission via CLI parameters
- Batch submission via CSV file
- Browser automation for dynamic form interaction
- Result persistence in JSON format
- Comprehensive error handling and retry logic
- Configuration management for customization
- macOS compatibility with local testing support

## Architecture

The system follows a modular architecture with clear separation of concerns:

```
┌─────────────────────────────────────────────────────────────┐
│                         CLI Tool                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Input      │  │    Form      │  │   Result     │      │
│  │   Parser     │─▶│  Automator   │─▶│   Store      │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│         │                  │                  │              │
│         ▼                  ▼                  ▼              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ CLI Args /   │  │   Browser    │  │  JSON File   │      │
│  │  CSV File    │  │   Driver     │  │   Storage    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

1. **Input Parser**: Processes CLI arguments or CSV files and validates input data
2. **Form Automator**: Controls browser automation, navigates the form, and handles submission
3. **Result Store**: Persists submission results to local JSON files
4. **Browser Driver**: Headless browser instance (Playwright/Puppeteer) for form interaction
5. **Configuration Manager**: Handles configuration file reading and CLI argument precedence

## Components and Interfaces

### Input Parser

**Purpose**: Parse and validate input data from CLI arguments or CSV files

**Interface**:
```typescript
interface InputParser {
  parseCliArgs(args: string[]): SubmissionRecord
  parseCsvFile(filePath: string): SubmissionRecord[]
  validateRecord(record: SubmissionRecord): ValidationResult
}

interface SubmissionRecord {
  fields: Map<string, FieldValue>
  metadata?: {
    rowNumber?: number
    source: 'cli' | 'csv'
  }
}

interface FieldValue {
  name: string
  value: string
  type: 'text' | 'dropdown' | 'radio' | 'checkbox'
}

interface ValidationResult {
  isValid: boolean
  missingFields: string[]
  invalidFields: Array<{field: string, reason: string}>
}
```

**Responsibilities**:
- Parse command-line arguments into structured data
- Read and parse CSV files with header validation
- Validate that all required fields are present
- Validate field data types and values
- Handle type coercion where appropriate
- Generate detailed error messages for validation failures

### Form Automator

**Purpose**: Automate browser interaction with the Azure OpenAI form

**Interface**:
```typescript
interface FormAutomator {
  initialize(): Promise<void>
  submitForm(record: SubmissionRecord): Promise<SubmissionResult>
  cleanup(): Promise<void>
}

interface SubmissionResult {
  success: boolean
  timestamp: Date
  confirmationId?: string
  error?: {
    message: string
    code: string
    field?: string
  }
  retryCount: number
}
```

**Responsibilities**:
- Launch and manage headless browser instances
- Navigate to the form URL
- Wait for dynamic JavaScript content to load
- Locate form fields by identifier
- Populate fields with appropriate values based on field type
- Handle different field types (text, dropdown, radio, checkbox)
- Submit the form
- Wait for and capture server response
- Extract confirmation identifiers and status
- Implement retry logic for transient failures
- Handle timeouts and missing fields
- Close browser instances after completion

**Browser Automation Strategy**:
- Use Playwright as the primary browser automation library (better TypeScript support, cross-browser)
- Launch browser in headless mode for performance
- Wait for network idle state before interacting with form
- Use explicit waits for dynamic elements
- Implement page object pattern for form interaction
- Capture screenshots on errors for debugging

### Result Store

**Purpose**: Persist submission results to local storage

**Interface**:
```typescript
interface ResultStore {
  saveResult(result: SubmissionResult, record: SubmissionRecord): Promise<void>
  getResultFilePath(): string
}

interface StoredResult {
  id: string
  timestamp: string
  inputData: Record<string, any>
  outcome: {
    success: boolean
    confirmationId?: string
    error?: string
  }
  metadata: {
    retryCount: number
    duration: number
  }
}
```

**Responsibilities**:
- Generate unique identifiers for each result
- Serialize results to JSON format
- Append results to existing files without overwriting
- Create result files if they don't exist
- Include error messages in failed submission records
- Ensure atomic writes to prevent corruption
- Handle file system errors gracefully

### Configuration Manager

**Purpose**: Manage application configuration from files and CLI arguments

**Interface**:
```typescript
interface ConfigManager {
  loadConfig(): Config
  mergeWithCliArgs(config: Config, args: CliArgs): Config
}

interface Config {
  formUrl: string
  timeouts: {
    pageLoad: number
    submission: number
    fieldInteraction: number
  }
  outputDirectory: string
  browserOptions: {
    headless: boolean
    slowMo: number
    viewport: {width: number, height: number}
  }
  retryPolicy: {
    maxRetries: number
    retryDelay: number
  }
  logging: {
    level: 'debug' | 'info' | 'warn' | 'error'
    logFile: string
  }
}
```

**Responsibilities**:
- Read configuration from JSON/YAML file
- Provide default values when config file doesn't exist
- Allow CLI arguments to override config file values
- Validate configuration values
- Log errors for invalid configuration

## Data Models

### Form Field Mapping

The Azure OpenAI form contains the following field types that need to be mapped:

```typescript
interface FormFieldDefinition {
  identifier: string        // DOM selector or data attribute
  name: string             // Human-readable name
  type: FieldType
  required: boolean
  validation?: ValidationRule
}

type FieldType = 
  | 'text'
  | 'email'
  | 'textarea'
  | 'dropdown'
  | 'radio'
  | 'checkbox'
  | 'date'

interface ValidationRule {
  pattern?: RegExp
  minLength?: number
  maxLength?: number
  allowedValues?: string[]
}
```

### Submission Record

```typescript
interface SubmissionRecord {
  fields: Map<string, FieldValue>
  metadata: {
    source: 'cli' | 'csv'
    rowNumber?: number
    timestamp: Date
  }
}
```

### Result Record

```typescript
interface ResultRecord {
  id: string                    // UUID v4
  timestamp: string             // ISO 8601 format
  inputData: {
    [fieldName: string]: any
  }
  outcome: {
    success: boolean
    confirmationId?: string
    statusCode?: number
    error?: {
      message: string
      code: string
      field?: string
    }
  }
  metadata: {
    retryCount: number
    duration: number            // milliseconds
    source: 'cli' | 'csv'
    rowNumber?: number
  }
}
```

### CSV File Format

The CSV file must follow this structure:

```csv
field_name_1,field_name_2,field_name_3,...
value_1,value_2,value_3,...
value_1,value_2,value_3,...
```

Requirements:
- First row must be header with field names matching form identifiers
- Field names are case-sensitive
- Empty values are allowed for optional fields
- Values containing commas must be quoted
- UTF-8 encoding

