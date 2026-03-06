import { SubmissionResult, SubmissionRecord, ResultRecord, Config } from '../types';
import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

/**
 * ResultStore handles persisting submission results to local JSON files
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 6.3, 6.4, 10.2
 */
export class ResultStore {
  private config: Config;
  private resultFilePath: string;

  constructor(config: Config) {
    this.config = config;
    // Expand tilde and normalize path for macOS compatibility (Requirements 6.3, 10.2)
    const expandedPath = this.expandPath(config.outputDirectory);
    this.resultFilePath = path.join(expandedPath, 'results.json');
  }

  /**
   * Expand tilde (~) in paths for macOS home directory support
   * Requirements: 6.3
   */
  private expandPath(filePath: string): string {
    if (filePath.startsWith('~/') || filePath === '~') {
      return path.join(os.homedir(), filePath.slice(1));
    }
    return filePath;
  }

  /**
   * Save a submission result to the JSON file
   * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6
   */
  async saveResult(result: SubmissionResult, record: SubmissionRecord): Promise<void> {
    // Generate unique UUID v4 identifier (Requirement 4.6)
    const id = uuidv4();

    // Convert SubmissionRecord fields Map to plain object
    const inputData: Record<string, any> = {};
    record.fields.forEach((fieldValue, fieldName) => {
      inputData[fieldName] = fieldValue.value;
    });

    // Create result record (Requirements 4.1, 4.5)
    const resultRecord: ResultRecord = {
      id,
      timestamp: result.timestamp.toISOString(),
      inputData,
      outcome: {
        success: result.success,
        confirmationId: result.confirmationId,
        error: result.error ? {
          message: result.error.message,
          code: result.error.code,
          field: result.error.field,
        } : undefined,
      },
      metadata: {
        retryCount: result.retryCount,
        duration: 0, // Duration will be calculated by caller if needed
        source: record.metadata?.source || 'cli',
        rowNumber: record.metadata?.rowNumber,
      },
    };

    // Ensure output directory exists (Requirement 4.4)
    await this.ensureOutputDirectory();

    // Perform atomic write to prevent file corruption (Requirement 4.6)
    await this.atomicAppend(resultRecord);
  }

  /**
   * Get the path to the result file
   * Requirements: 4.2, 6.3, 10.2
   */
  getResultFilePath(): string {
    return this.resultFilePath;
  }

  /**
   * Ensure the output directory exists, create if it doesn't
   * Requirements: 4.4, 6.4
   */
  private async ensureOutputDirectory(): Promise<void> {
    const dir = path.dirname(this.resultFilePath);
    
    if (!fs.existsSync(dir)) {
      // Create directory with appropriate permissions for macOS (Requirement 6.4)
      // Mode 0o755 gives owner full access, group and others read+execute
      await fs.promises.mkdir(dir, { recursive: true, mode: 0o755 });
    }
  }

  /**
   * Atomically append result to file without overwriting existing data
   * Requirements: 4.3, 4.6, 6.4
   */
  private async atomicAppend(resultRecord: ResultRecord): Promise<void> {
    let results: ResultRecord[] = [];

    // Read existing results if file exists (Requirement 4.3)
    if (fs.existsSync(this.resultFilePath)) {
      try {
        const fileContent = await fs.promises.readFile(this.resultFilePath, 'utf-8');
        results = JSON.parse(fileContent);
        
        // Validate that we got an array
        if (!Array.isArray(results)) {
          throw new Error('Result file does not contain a valid array');
        }
      } catch (error) {
        // If file is corrupted or invalid, back it up and start fresh
        if (error instanceof Error) {
          const backupPath = `${this.resultFilePath}.backup.${Date.now()}`;
          await fs.promises.copyFile(this.resultFilePath, backupPath);
          console.warn(`Corrupted result file backed up to ${backupPath}`);
          results = [];
        }
      }
    }

    // Append new result (Requirement 4.3)
    results.push(resultRecord);

    // Write to temporary file first for atomic operation (Requirement 4.6)
    const tempFilePath = `${this.resultFilePath}.tmp`;
    await fs.promises.writeFile(
      tempFilePath,
      JSON.stringify(results, null, 2),
      { encoding: 'utf-8', mode: 0o644 } // Set appropriate file permissions for macOS (Requirement 6.4)
    );

    // Atomically rename temp file to actual file (Requirement 4.6)
    await fs.promises.rename(tempFilePath, this.resultFilePath);
  }
}
