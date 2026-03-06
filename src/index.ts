#!/usr/bin/env node

import { Command } from 'commander';
import { ConfigManager } from './components/ConfigManager';
import { InputParser } from './components/InputParser';
import { FormAutomator } from './components/FormAutomator';
import { ResultStore } from './components/ResultStore';
import type { FormFieldDefinition } from './types';
import * as fs from 'fs';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';

/**
 * Main CLI entry point for Azure OpenAI Form Automation tool
 * Requirements: 1.1, 2.1, 10.3
 */

/**
 * Update a specific row in the CSV file with the confirmation ID
 * @param csvFilePath - Path to the CSV file
 * @param rowNumber - Row number to update (1-based, where row 1 is the header)
 * @param confirmationId - The confirmation ID to write
 */
async function updateCsvWithConfirmationId(
  csvFilePath: string,
  rowNumber: number,
  confirmationId: string
): Promise<void> {
  try {
    // Read the CSV file
    const fileContent = fs.readFileSync(csvFilePath, 'utf-8');
    
    // Parse CSV
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_quotes: true,
    });
    
    // Calculate the array index (rowNumber is 1-based with header, so data row 1 is index 0)
    const dataRowIndex = rowNumber - 2; // -2 because rowNumber includes header row
    
    if (dataRowIndex < 0 || dataRowIndex >= records.length) {
      console.warn(`Warning: Row ${rowNumber} is out of bounds, cannot update CSV`);
      return;
    }
    
    // Update the confirmationId for this row
    records[dataRowIndex].confirmationId = confirmationId;
    
    // Get the column headers from the first record
    const headers = Object.keys(records[0]);
    
    // Convert back to CSV string
    const updatedCsv = stringify(records, {
      header: true,
      columns: headers,
    });
    
    // Write back to file
    fs.writeFileSync(csvFilePath, updatedCsv, 'utf-8');
    
    console.log(`    ✓ Updated CSV row ${rowNumber} with confirmation ID`);
  } catch (error) {
    console.warn(
      `Warning: Failed to update CSV file: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

// Form field definitions for Azure OpenAI Services Limited Access Application
// Based on the actual form at https://customervoice.microsoft.com/...
const formFieldDefinitions: FormFieldDefinition[] = [
  {
    identifier: 'firstName',
    name: 'firstName',
    type: 'text',
    required: true,
  },
  {
    identifier: 'lastName',
    name: 'lastName',
    type: 'text',
    required: true,
  },
  {
    identifier: 'subscriptionId',
    name: 'subscriptionId',
    type: 'text',
    required: true,
  },
  {
    identifier: 'email',
    name: 'email',
    type: 'email',
    required: true,
  },
  {
    identifier: 'companyName',
    name: 'companyName',
    type: 'text',
    required: true,
  },
  {
    identifier: 'scenario',
    name: 'scenario',
    type: 'textarea',
    required: true,
  },
  {
    identifier: 'streetAddress',
    name: 'streetAddress',
    type: 'text',
    required: true,
  },
  {
    identifier: 'city',
    name: 'city',
    type: 'text',
    required: true,
  },
  {
    identifier: 'zipCode',
    name: 'zipCode',
    type: 'text',
    required: true,
  },
  {
    identifier: 'country',
    name: 'country',
    type: 'text',
    required: true,
  },
  {
    identifier: 'ownOrganization',
    name: 'ownOrganization',
    type: 'radio',
    required: true,
    validation: {
      allowedValues: ['My own organization'],
    },
  },
  {
    identifier: 'acknowledgement',
    name: 'acknowledgement',
    type: 'checkbox',
    required: true,
  },
  {
    identifier: 'survey',
    name: 'survey',
    type: 'text',
    required: false,
  },
];

const program = new Command();

program
  .name('azure-form')
  .description('CLI tool for automating Azure OpenAI Services Limited Access Application form submissions')
  .version('1.0.0');

// Single submission mode - individual parameters
program
  .command('submit')
  .description('Submit a single form with individual parameters')
  .option('--firstName <value>', 'Your First Name')
  .option('--lastName <value>', 'Your Last Name')
  .option('--subscriptionId <value>', 'Azure Subscription ID')
  .option('--email <value>', 'Company Email Address')
  .option('--companyName <value>', 'Company Name')
  .option('--scenario <value>', 'Scenario(s) for using this model')
  .option('--streetAddress <value>', 'Company street address')
  .option('--city <value>', 'Company city name')
  .option('--zipCode <value>', 'Company zip code')
  .option('--country <value>', 'Company country name')
  .option('--ownOrganization <value>', 'Confirm own organization (default: "My own organization")', 'My own organization')
  .option('--acknowledgement <value>', 'Acknowledge terms (true/false)', 'true')
  .option('--survey <value>', '(Optional) Survey link')
  .option('-c, --config <path>', 'Path to configuration file', 'config.json')
  .option('--form-url <url>', 'Override form URL from configuration')
  .option('--timeout <seconds>', 'Override submission timeout (seconds)', parseInt)
  .option('--headless <boolean>', 'Run browser in headless mode (true/false)', (val) => val === 'true')
  .option('--output-dir <path>', 'Override output directory for results')
  .action(async (options) => {
    const startTime = Date.now();
    
    try {
      console.log('Starting single form submission...');
      
      // Load configuration (Requirement 1.4)
      const configManager = new ConfigManager(options.config);
      let config = configManager.loadConfig();
      
      // Apply CLI overrides to configuration (Requirement 10.3)
      if (options.formUrl) {
        config.formUrl = options.formUrl;
      }
      if (options.timeout) {
        config.timeouts.submission = options.timeout * 1000; // Convert to milliseconds
      }
      if (options.headless !== undefined) {
        config.browserOptions.headless = options.headless;
      }
      if (options.outputDir) {
        config.outputDirectory = options.outputDir;
      }
      
      // Convert Commander options to InputParser format (Requirement 1.1)
      // InputParser expects args in format: ['--fieldName', 'value', '--fieldName2', 'value2']
      const cliArgs: string[] = [];
      for (const fieldDef of formFieldDefinitions) {
        const value = options[fieldDef.identifier];
        if (value !== undefined) {
          cliArgs.push(`--${fieldDef.identifier}`, value);
        }
      }
      
      // Parse CLI arguments into submission record (Requirement 1.1)
      const inputParser = new InputParser(formFieldDefinitions);
      const submissionRecord = inputParser.parseCliArgs(cliArgs);
      
      console.log('Form data parsed successfully');
      console.log(`Submitting form with ${submissionRecord.fields.size} fields...`);
      
      // Initialize FormAutomator (Requirement 1.4)
      const formAutomator = new FormAutomator(config);
      await formAutomator.initialize();
      
      // Submit form (Requirement 1.4)
      const submissionResult = await formAutomator.submitForm(submissionRecord);
      
      // Calculate duration
      const duration = Date.now() - startTime;
      submissionResult.retryCount = submissionResult.retryCount || 0;
      
      // Store results using ResultStore (Requirement 1.4)
      const resultStore = new ResultStore(config);
      await resultStore.saveResult(submissionResult, submissionRecord);
      
      // Display success or error messages (Requirements 5.5, 5.6, 9.1, 9.2)
      if (submissionResult.success) {
        // Display success message with confirmation ID and timestamp (Requirement 9.1)
        console.log('\n✓ Form submission successful!');
        console.log(`  Timestamp: ${submissionResult.timestamp.toISOString()}`);
        if (submissionResult.confirmationId) {
          console.log(`  Confirmation ID: ${submissionResult.confirmationId}`);
        }
        console.log(`  Duration: ${(duration / 1000).toFixed(2)}s`);
        console.log(`  Results saved to: ${resultStore.getResultFilePath()}`);
        
        // Return success exit code (Requirement 5.6)
        process.exit(0);
      } else {
        // Display error messages for validation or submission failures (Requirement 5.5)
        console.error('\n✗ Form submission failed');
        console.error(`  Timestamp: ${submissionResult.timestamp.toISOString()}`);
        if (submissionResult.error) {
          console.error(`  Error: ${submissionResult.error.message}`);
          if (submissionResult.error.code) {
            console.error(`  Error Code: ${submissionResult.error.code}`);
          }
          if (submissionResult.error.field) {
            console.error(`  Field: ${submissionResult.error.field}`);
          }
        }
        console.error(`  Duration: ${(duration / 1000).toFixed(2)}s`);
        console.error(`  Results saved to: ${resultStore.getResultFilePath()}`);
        
        // Return non-zero exit code for failure (Requirement 5.6)
        process.exit(1);
      }
    } catch (error) {
      // Display error messages for validation or submission failures (Requirement 5.5)
      console.error('\n✗ Error during form submission');
      console.error(`  ${error instanceof Error ? error.message : String(error)}`);
      
      // Return non-zero exit code for failure (Requirement 5.6)
      process.exit(1);
    }
  });

// Batch submission mode - CSV file
program
  .command('batch')
  .description('Submit multiple forms from a CSV file')
  .requiredOption('-i, --input <path>', 'Path to CSV file containing form data')
  .option('-c, --config <path>', 'Path to configuration file', 'config.json')
  .option('--form-url <url>', 'Override form URL from configuration')
  .option('--timeout <seconds>', 'Override submission timeout (seconds)', parseInt)
  .option('--headless <boolean>', 'Run browser in headless mode (true/false)', (val) => val === 'true')
  .option('--output-dir <path>', 'Override output directory for results')
  .option('--force', 'Force resubmission of rows that already have a confirmation ID')
  .action(async (options) => {
    try {
      console.log('Starting batch form submission...');
      console.log(`Reading CSV file: ${options.input}`);
      
      // Load configuration
      const configManager = new ConfigManager(options.config);
      let config = configManager.loadConfig();
      
      // Apply CLI overrides to configuration (Requirement 10.3)
      if (options.formUrl) {
        config.formUrl = options.formUrl;
      }
      if (options.timeout) {
        config.timeouts.submission = options.timeout * 1000; // Convert to milliseconds
      }
      if (options.headless !== undefined) {
        config.browserOptions.headless = options.headless;
      }
      if (options.outputDir) {
        config.outputDirectory = options.outputDir;
      }
      
      // Parse CSV file into submission records (Requirement 2.1)
      const inputParser = new InputParser(formFieldDefinitions);
      const submissionRecords = inputParser.parseCsvFile(options.input);
      
      console.log(`Parsed ${submissionRecords.length} records from CSV file`);
      
      // Filter out rows that already have a confirmationId (unless --force is used)
      const recordsToProcess = options.force 
        ? submissionRecords 
        : submissionRecords.filter(record => !record.metadata?.confirmationId);
      
      const skippedCount = submissionRecords.length - recordsToProcess.length;
      
      if (skippedCount > 0) {
        console.log(`Skipping ${skippedCount} rows that already have a confirmation ID (use --force to resubmit)`);
      }
      
      console.log(`Processing ${recordsToProcess.length} rows\n`);
      
      if (recordsToProcess.length === 0) {
        console.log('No rows to process. All rows already have confirmation IDs.');
        process.exit(0);
      }
      
      // Initialize ResultStore for saving results (Requirement 2.5)
      const resultStore = new ResultStore(config);
      
      // Track batch statistics (Requirement 9.3)
      let successCount = 0;
      let failedCount = 0;
      let skippedRows: number[] = [];
      const failedRows: number[] = [];
      
      // Collect skipped row numbers
      if (skippedCount > 0) {
        skippedRows = submissionRecords
          .filter(record => record.metadata?.confirmationId)
          .map(record => record.metadata?.rowNumber || 0);
      }
      
      // Process each CSV row sequentially through FormAutomator (Requirement 2.5)
      for (let i = 0; i < recordsToProcess.length; i++) {
        const record = recordsToProcess[i];
        const rowNumber = record.metadata?.rowNumber || i + 2; // +2 because row 1 is header, array is 0-indexed
        
        // Display progress during batch processing (Requirement 9.3)
        console.log(`[${i + 1}/${recordsToProcess.length}] Processing row ${rowNumber}...`);
        
        try {
          const startTime = Date.now();
          
          // Initialize FormAutomator for this submission
          const formAutomator = new FormAutomator(config);
          await formAutomator.initialize();
          
          // Submit form
          const submissionResult = await formAutomator.submitForm(record);
          
          // Calculate duration
          const duration = Date.now() - startTime;
          submissionResult.retryCount = submissionResult.retryCount || 0;
          
          // Store result
          await resultStore.saveResult(submissionResult, record);
          
          // Update statistics and display result
          if (submissionResult.success) {
            successCount++;
            console.log(`  ✓ Success (${(duration / 1000).toFixed(2)}s)`);
            if (submissionResult.confirmationId) {
              console.log(`    Confirmation ID: ${submissionResult.confirmationId}`);
              
              // Update the CSV file with the confirmation ID
              await updateCsvWithConfirmationId(
                options.input,
                rowNumber,
                submissionResult.confirmationId
              );
            }
          } else {
            // Continue processing remaining rows when one submission fails (Requirement 2.6)
            failedCount++;
            failedRows.push(rowNumber);
            console.error(`  ✗ Failed (${(duration / 1000).toFixed(2)}s)`);
            if (submissionResult.error) {
              console.error(`    Error: ${submissionResult.error.message}`);
            }
            // Log row numbers for failed submissions (Requirement 5.4)
            console.error(`    Row ${rowNumber} failed`);
          }
        } catch (error) {
          // Continue processing remaining rows when one submission fails (Requirement 2.6)
          failedCount++;
          failedRows.push(rowNumber);
          console.error(`  ✗ Error: ${error instanceof Error ? error.message : String(error)}`);
          // Log row numbers for failed submissions (Requirement 5.4)
          console.error(`    Row ${rowNumber} failed`);
          
          // Still save the error result
          try {
            const errorResult = {
              success: false,
              timestamp: new Date(),
              error: {
                message: error instanceof Error ? error.message : String(error),
                code: 'PROCESSING_ERROR',
              },
              retryCount: 0,
            };
            await resultStore.saveResult(errorResult, record);
          } catch (saveError) {
            console.error(`    Failed to save error result: ${saveError instanceof Error ? saveError.message : String(saveError)}`);
          }
        }
        
        console.log(''); // Empty line for readability
      }
      
      // Display summary with total, successful, and failed submission counts (Requirement 9.3)
      console.log('='.repeat(60));
      console.log('Batch Submission Summary');
      console.log('='.repeat(60));
      console.log(`Total rows in CSV:      ${submissionRecords.length}`);
      console.log(`Processed:              ${recordsToProcess.length}`);
      console.log(`Skipped:                ${skippedCount}`);
      console.log(`Successful:             ${successCount}`);
      console.log(`Failed:                 ${failedCount}`);
      
      if (skippedRows.length > 0) {
        console.log(`Skipped rows:           ${skippedRows.join(', ')}`);
      }
      
      if (failedRows.length > 0) {
        console.log(`Failed rows:            ${failedRows.join(', ')}`);
      }
      
      // Display result file path after completion (Requirement 9.4)
      console.log(`\nResults saved to: ${resultStore.getResultFilePath()}`);
      console.log('='.repeat(60));
      
      // Return non-zero exit code if any submissions failed (Requirement 5.6)
      if (failedCount > 0) {
        process.exit(1);
      } else {
        process.exit(0);
      }
    } catch (error) {
      console.error('Error during batch submission:', error instanceof Error ? error.message : error);
      process.exit(1);
    }
  });

// Parse command-line arguments
program.parse(process.argv);

// Show help if no command provided
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
