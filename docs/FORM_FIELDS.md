# Form Fields Documentation

This document provides comprehensive information about all supported form fields for the Azure OpenAI Form Automation CLI tool.

## Overview

The tool supports 13 form fields for the Azure OpenAI Services Limited Access Application form. Each field has specific data type requirements, validation rules, and usage guidelines.

## Supported Form Fields

### 1. First Name

- **Field Identifier**: `firstName`
- **Display Name**: Your First Name
- **Data Type**: Text (string)
- **Required**: Yes
- **Field Type**: Text input
- **Description**: Your first name
- **Validation Rules**:
  - Must not be empty
  - Whitespace is automatically trimmed
- **Example Values**:
  - `John`
  - `Jane`
  - `Michael`

### 2. Last Name

- **Field Identifier**: `lastName`
- **Display Name**: Your Last Name
- **Data Type**: Text (string)
- **Required**: Yes
- **Field Type**: Text input
- **Description**: Your last name
- **Validation Rules**:
  - Must not be empty
  - Whitespace is automatically trimmed
- **Example Values**:
  - `Smith`
  - `Johnson`
  - `Williams`

### 3. Subscription ID

- **Field Identifier**: `subscriptionId`
- **Display Name**: Azure Subscription ID
- **Data Type**: Text (string)
- **Required**: Yes
- **Field Type**: Text input
- **Description**: Your Azure subscription ID (GUID format)
- **Validation Rules**:
  - Must not be empty
  - Whitespace is automatically trimmed
- **Example Values**:
  - `12345678-1234-1234-1234-123456789012`
  - `abcdef12-3456-7890-abcd-ef1234567890`

### 4. Email

- **Field Identifier**: `email`
- **Display Name**: Company Email Address
- **Data Type**: Email (string)
- **Required**: Yes
- **Field Type**: Email input
- **Description**: Company contact email address for the application
- **Validation Rules**:
  - Must be a valid email format (contains @ and domain)
  - Automatically converted to lowercase
  - Must match pattern: `[text]@[domain].[extension]`
  - Whitespace is automatically trimmed
- **Example Values**:
  - `contact@example.com`
  - `admin@techstart.io`
  - `info@dataflow.com`

### 5. Company Name

- **Field Identifier**: `companyName`
- **Display Name**: Company Name
- **Data Type**: Text (string)
- **Required**: Yes
- **Field Type**: Text input
- **Description**: The legal name of the company or organization applying for Azure OpenAI access
- **Validation Rules**:
  - Must not be empty
  - Whitespace is automatically trimmed
- **Example Values**:
  - `Acme Corporation`
  - `TechStart Inc`
  - `DataFlow LLC`

### 6. Scenario

- **Field Identifier**: `scenario`
- **Display Name**: Scenario(s) for using this model
- **Data Type**: Text (string)
- **Required**: Yes
- **Field Type**: Textarea
- **Description**: Detailed description of how Azure OpenAI services will be used
- **Validation Rules**:
  - Must not be empty
  - Whitespace is automatically trimmed
  - Can contain multiple lines of text
- **Example Values**:
  - `Testing AI integration for customer support`
  - `Building automated content generation system`
  - `Implementing document analysis pipeline`

### 7. Street Address

- **Field Identifier**: `streetAddress`
- **Display Name**: Company street address
- **Data Type**: Text (string)
- **Required**: Yes
- **Field Type**: Text input
- **Description**: Company's physical street address
- **Validation Rules**:
  - Must not be empty
  - Whitespace is automatically trimmed
- **Example Values**:
  - `123 Main Street`
  - `456 Tech Boulevard, Suite 100`
  - `789 Innovation Drive`

### 8. City

- **Field Identifier**: `city`
- **Display Name**: Company city name
- **Data Type**: Text (string)
- **Required**: Yes
- **Field Type**: Text input
- **Description**: City where the company is located
- **Validation Rules**:
  - Must not be empty
  - Whitespace is automatically trimmed
- **Example Values**:
  - `San Francisco`
  - `New York`
  - `Seattle`

### 9. Zip Code

- **Field Identifier**: `zipCode`
- **Display Name**: Company zip code
- **Data Type**: Text (string)
- **Required**: Yes
- **Field Type**: Text input
- **Description**: Postal/zip code for the company address
- **Validation Rules**:
  - Must not be empty
  - Whitespace is automatically trimmed
- **Example Values**:
  - `94102`
  - `10001`
  - `98101`

### 10. Country

- **Field Identifier**: `country`
- **Display Name**: Company country name
- **Data Type**: Text (string)
- **Required**: Yes
- **Field Type**: Text input
- **Description**: Country where the company is located
- **Validation Rules**:
  - Must not be empty
  - Whitespace is automatically trimmed
- **Example Values**:
  - `United States`
  - `Canada`
  - `United Kingdom`

### 11. Own Organization

- **Field Identifier**: `ownOrganization`
- **Display Name**: Confirm own organization
- **Data Type**: Text (string)
- **Required**: Yes
- **Field Type**: Radio button
- **Description**: Confirmation that you represent your own organization
- **Validation Rules**:
  - Must be exactly: `My own organization`
- **Allowed Values**:
  - `My own organization`
- **Default Value**: `My own organization`

### 12. Acknowledgement

- **Field Identifier**: `acknowledgement`
- **Display Name**: Acknowledge terms
- **Data Type**: Boolean
- **Required**: Yes
- **Field Type**: Checkbox
- **Description**: Acknowledgement of terms and conditions
- **Validation Rules**:
  - Must be checked (true)
- **Allowed Values**:
  - `true`, `false`, `yes`, `no`, `1`, `0`, `checked`, `unchecked`
- **Default Value**: `true`

### 13. Survey

- **Field Identifier**: `survey`
- **Display Name**: Survey link (optional)
- **Data Type**: Text (string)
- **Required**: No
- **Field Type**: Text input
- **Description**: Optional survey link or feedback
- **Validation Rules**:
  - Can be empty
  - Whitespace is automatically trimmed
- **Example Values**:
  - `https://example.com/survey`
  - (empty)

## Field Types Reference

The tool supports the following field types for form automation:

### Text Input (`text`)
- Standard single-line text input
- Used for: First Name, Last Name, Subscription ID, Company Name, Street Address, City, Zip Code, Country, Survey
- Accepts any string value
- Whitespace is trimmed automatically

### Email Input (`email`)
- Specialized text input with email validation
- Used for: Email
- Validates email format
- Automatically converts to lowercase

### Textarea (`textarea`)
- Multi-line text input
- Used for: Scenario
- Accepts longer text descriptions
- Preserves line breaks

### Radio Button (`radio`)
- Single selection from multiple options
- Used for: Own Organization
- Requires exact value match
- Default: `My own organization`

### Checkbox (`checkbox`)
- Boolean on/off selection
- Used for: Acknowledgement
- Accepts: `true`, `false`, `yes`, `no`, `1`, `0`, `checked`, `unchecked`
- Default: `true`

### Dropdown (`dropdown`)
- Select menu with predefined options
- Not currently used in the form
- Supports selection by value or label

### Date (`date`)
- Date input field
- Not currently used in the form
- Automatically normalized to ISO 8601 format (YYYY-MM-DD)

## CSV File Format

When using batch submission mode, your CSV file must follow this structure:

### CSV Template

```csv
firstName,lastName,subscriptionId,email,companyName,scenario,streetAddress,city,zipCode,country,ownOrganization,acknowledgement,survey
John,Doe,12345678-1234-1234-1234-123456789012,john.doe@acme.com,Acme Corp,Testing AI integration for customer support,123 Main Street,San Francisco,94102,United States,My own organization,true,
Jane,Smith,abcdef12-3456-7890-abcd-ef1234567890,jane.smith@techstart.io,TechStart Inc,Building automated content generation system,456 Tech Boulevard,New York,10001,United States,My own organization,true,https://example.com/survey
Michael,Johnson,98765432-9876-5432-9876-543210987654,michael.j@dataflow.com,DataFlow LLC,Implementing document analysis pipeline,789 Innovation Drive,Seattle,98101,United States,My own organization,true,
```

### CSV Requirements

1. **Header Row**: First row must contain field identifiers (case-sensitive)
2. **Required Columns**: All required fields must be present as columns (firstName, lastName, subscriptionId, email, companyName, scenario, streetAddress, city, zipCode, country, ownOrganization, acknowledgement)
3. **Optional Columns**: survey field is optional and can be empty
4. **Column Order**: Columns can be in any order
5. **Empty Values**: Optional fields can have empty values
6. **Quoting**: Values containing commas must be enclosed in quotes
7. **Encoding**: File must be UTF-8 encoded
8. **Line Endings**: Both Unix (LF) and Windows (CRLF) line endings are supported

### CSV Example with Quotes

```csv
firstName,lastName,subscriptionId,email,companyName,scenario,streetAddress,city,zipCode,country,ownOrganization,acknowledgement,survey
John,Doe,12345678-1234-1234-1234-123456789012,contact@acme.com,"Acme Corp, Inc.","Testing AI integration for customer support, chatbots, and automation","123 Main Street, Suite 100",San Francisco,94102,United States,My own organization,true,
Jane,Smith,abcdef12-3456-7890-abcd-ef1234567890,admin@techstart.io,TechStart,Building content generation,456 Tech Boulevard,New York,10001,United States,My own organization,true,
```

## CLI Parameter Format

When using single submission mode, provide parameters using the `--` prefix:

### Command Format

```bash
azure-form submit \
  --firstName "John" \
  --lastName "Doe" \
  --subscriptionId "12345678-1234-1234-1234-123456789012" \
  --email "john.doe@example.com" \
  --companyName "Your Company" \
  --scenario "Your scenario description" \
  --streetAddress "123 Main Street" \
  --city "San Francisco" \
  --zipCode "94102" \
  --country "United States" \
  --ownOrganization "My own organization" \
  --acknowledgement "true" \
  --survey "https://example.com/survey"
```

### Parameter Rules

1. **Prefix**: All parameters must start with `--`
2. **Field Names**: Use exact field identifiers (case-sensitive)
3. **Values**: Provide value after the parameter name
4. **Quotes**: Use quotes for values containing spaces
5. **Required**: All required fields must be provided (firstName, lastName, subscriptionId, email, companyName, scenario, streetAddress, city, zipCode, country, ownOrganization, acknowledgement)
6. **Optional**: survey field is optional

### CLI Example

```bash
azure-form submit \
  --firstName "John" \
  --lastName "Doe" \
  --subscriptionId "12345678-1234-1234-1234-123456789012" \
  --email "contact@acme.com" \
  --companyName "Acme Corporation" \
  --scenario "Testing AI integration for customer support" \
  --streetAddress "123 Main Street" \
  --city "San Francisco" \
  --zipCode "94102" \
  --country "United States"
```

## Data Type Coercion

The tool automatically attempts to coerce input values to the expected data type:

### Email Coercion
- Converts to lowercase: `Contact@Example.COM` → `contact@example.com`
- Trims whitespace: ` user@example.com ` → `user@example.com`

### Text Coercion
- Trims whitespace: ` Company Name ` → `Company Name`

### Checkbox Coercion (for future use)
- `yes`, `y`, `1`, `true`, `on` → `true`
- `no`, `n`, `0`, `false`, `off`, `` → `false`

### Date Coercion (for future use)
- Normalizes to ISO 8601: `12/31/2023` → `2023-12-31`

## Validation Error Messages

When validation fails, you'll receive specific error messages:

### Missing Required Fields
```
Missing required parameters: Company Name, Email
```

### Invalid Email Format
```
Email: Invalid email format
```

### Unknown Field
```
Unknown field: invalidFieldName
```

### CSV Header Validation
```
CSV header validation failed: Missing required columns: Company Name, Email
```

## Field Mapping

The tool uses multiple strategies to locate form fields on the web page:

1. By `name` attribute: `[name="companyName"]`
2. By `id` attribute: `[id="companyName"]`
3. By `data-field` attribute: `[data-field="companyName"]`
4. By `aria-label` attribute: `[aria-label="companyName"]`
5. By label text: `label:has-text("Company Name") + input`

This ensures compatibility with various form implementations.

## Best Practices

### For Single Submissions
- Always provide all required fields (firstName, lastName, subscriptionId, email, companyName, scenario, streetAddress, city, zipCode, country, ownOrganization, acknowledgement)
- Use quotes for values containing spaces or special characters
- Verify email addresses are valid before submission
- Provide detailed scenario descriptions
- Use valid Azure subscription ID format (GUID)

### For Batch Submissions
- Validate your CSV file before submission
- Ensure all required columns are present
- Use consistent formatting across all rows
- Test with a small sample before processing large batches
- Keep a backup of your CSV file

### For Scenario Descriptions
- Be specific and detailed
- Explain the business problem you're solving
- Mention specific Azure OpenAI features you plan to use
- Include expected scale and usage patterns

## Troubleshooting

### Common Issues

**Issue**: "Missing required parameters"
- **Solution**: Ensure all required fields are provided (firstName, lastName, subscriptionId, email, companyName, scenario, streetAddress, city, zipCode, country, ownOrganization, acknowledgement)

**Issue**: "Invalid email format"
- **Solution**: Verify email contains @ symbol and valid domain

**Issue**: "CSV header validation failed"
- **Solution**: Check that CSV header row uses exact field identifiers

**Issue**: "Field could not be located on the form"
- **Solution**: Verify the form URL is correct and the form structure hasn't changed

**Issue**: "Invalid subscription ID format"
- **Solution**: Ensure subscription ID is in GUID format (e.g., 12345678-1234-1234-1234-123456789012)

## Future Field Support

The tool architecture supports additional field types that may be added in future versions:

- Dropdown menus with predefined options
- Radio button groups for single selection
- Checkboxes for boolean options
- Date pickers for date selection
- File uploads for document submission

To request support for additional fields, please refer to the project documentation or contact the development team.
