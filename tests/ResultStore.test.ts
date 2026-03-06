import { ResultStore } from '../src/components/ResultStore';
import { SubmissionResult, SubmissionRecord, Config } from '../src/types';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('ResultStore', () => {
  let tempDir: string;
  let config: Config;
  let resultStore: ResultStore;

  beforeEach(() => {
    // Create a temporary directory for test result files
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'result-test-'));

    // Create test configuration
    config = {
      formUrl: 'https://example.com/form',
      timeouts: {
        pageLoad: 30000,
        submission: 30000,
        fieldInteraction: 5000,
      },
      outputDirectory: tempDir,
      browserOptions: {
        headless: true,
        slowMo: 0,
        viewport: { width: 1280, height: 720 },
      },
      retryPolicy: {
        maxRetries: 3,
        retryDelay: 1000,
      },
      logging: {
        level: 'info',
        logFile: './logs/app.log',
      },
    };

    resultStore = new ResultStore(config);
  });

  afterEach(() => {
    // Clean up temporary directory
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('saveResult', () => {
    it('should create result file if it does not exist', async () => {
      const submissionResult: SubmissionResult = {
        success: true,
        timestamp: new Date('2024-01-15T10:30:00Z'),
        confirmationId: 'CONF-12345',
        retryCount: 0,
      };

      const submissionRecord: SubmissionRecord = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' }],
        ]),
        metadata: {
          source: 'cli',
        },
      };

      await resultStore.saveResult(submissionResult, submissionRecord);

      const resultFilePath = resultStore.getResultFilePath();
      expect(fs.existsSync(resultFilePath)).toBe(true);
    });

    it('should save result with unique UUID identifier', async () => {
      const submissionResult: SubmissionResult = {
        success: true,
        timestamp: new Date('2024-01-15T10:30:00Z'),
        confirmationId: 'CONF-12345',
        retryCount: 0,
      };

      const submissionRecord: SubmissionRecord = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' }],
        ]),
        metadata: {
          source: 'cli',
        },
      };

      await resultStore.saveResult(submissionResult, submissionRecord);

      const resultFilePath = resultStore.getResultFilePath();
      const fileContent = fs.readFileSync(resultFilePath, 'utf-8');
      const results = JSON.parse(fileContent);

      expect(results).toHaveLength(1);
      expect(results[0].id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    it('should save successful submission with all required fields', async () => {
      const submissionResult: SubmissionResult = {
        success: true,
        timestamp: new Date('2024-01-15T10:30:00Z'),
        confirmationId: 'CONF-12345',
        retryCount: 0,
      };

      const submissionRecord: SubmissionRecord = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' }],
        ]),
        metadata: {
          source: 'cli',
        },
      };

      await resultStore.saveResult(submissionResult, submissionRecord);

      const resultFilePath = resultStore.getResultFilePath();
      const fileContent = fs.readFileSync(resultFilePath, 'utf-8');
      const results = JSON.parse(fileContent);

      expect(results).toHaveLength(1);
      expect(results[0].timestamp).toBe('2024-01-15T10:30:00.000Z');
      expect(results[0].inputData.companyName).toBe('Acme Corp');
      expect(results[0].inputData.email).toBe('test@example.com');
      expect(results[0].outcome.success).toBe(true);
      expect(results[0].outcome.confirmationId).toBe('CONF-12345');
      expect(results[0].metadata.retryCount).toBe(0);
      expect(results[0].metadata.source).toBe('cli');
    });

    it('should save failed submission with error message', async () => {
      const submissionResult: SubmissionResult = {
        success: false,
        timestamp: new Date('2024-01-15T10:30:00Z'),
        error: {
          message: 'Form field not found',
          code: 'FIELD_NOT_FOUND',
          field: 'companyName',
        },
        retryCount: 2,
      };

      const submissionRecord: SubmissionRecord = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' }],
        ]),
        metadata: {
          source: 'cli',
        },
      };

      await resultStore.saveResult(submissionResult, submissionRecord);

      const resultFilePath = resultStore.getResultFilePath();
      const fileContent = fs.readFileSync(resultFilePath, 'utf-8');
      const results = JSON.parse(fileContent);

      expect(results).toHaveLength(1);
      expect(results[0].outcome.success).toBe(false);
      expect(results[0].outcome.error.message).toBe('Form field not found');
      expect(results[0].outcome.error.code).toBe('FIELD_NOT_FOUND');
      expect(results[0].outcome.error.field).toBe('companyName');
      expect(results[0].metadata.retryCount).toBe(2);
    });

    it('should append new results without overwriting existing data', async () => {
      const result1: SubmissionResult = {
        success: true,
        timestamp: new Date('2024-01-15T10:30:00Z'),
        confirmationId: 'CONF-1',
        retryCount: 0,
      };

      const record1: SubmissionRecord = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Company 1', type: 'text' }],
        ]),
        metadata: { source: 'cli' },
      };

      await resultStore.saveResult(result1, record1);

      const result2: SubmissionResult = {
        success: true,
        timestamp: new Date('2024-01-15T11:00:00Z'),
        confirmationId: 'CONF-2',
        retryCount: 0,
      };

      const record2: SubmissionRecord = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Company 2', type: 'text' }],
        ]),
        metadata: { source: 'cli' },
      };

      await resultStore.saveResult(result2, record2);

      const resultFilePath = resultStore.getResultFilePath();
      const fileContent = fs.readFileSync(resultFilePath, 'utf-8');
      const results = JSON.parse(fileContent);

      expect(results).toHaveLength(2);
      expect(results[0].inputData.companyName).toBe('Company 1');
      expect(results[0].outcome.confirmationId).toBe('CONF-1');
      expect(results[1].inputData.companyName).toBe('Company 2');
      expect(results[1].outcome.confirmationId).toBe('CONF-2');
    });

    it('should include CSV metadata when source is csv', async () => {
      const submissionResult: SubmissionResult = {
        success: true,
        timestamp: new Date('2024-01-15T10:30:00Z'),
        confirmationId: 'CONF-12345',
        retryCount: 0,
      };

      const submissionRecord: SubmissionRecord = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' }],
        ]),
        metadata: {
          source: 'csv',
          rowNumber: 5,
        },
      };

      await resultStore.saveResult(submissionResult, submissionRecord);

      const resultFilePath = resultStore.getResultFilePath();
      const fileContent = fs.readFileSync(resultFilePath, 'utf-8');
      const results = JSON.parse(fileContent);

      expect(results).toHaveLength(1);
      expect(results[0].metadata.source).toBe('csv');
      expect(results[0].metadata.rowNumber).toBe(5);
    });

    it('should handle multiple fields in submission record', async () => {
      const submissionResult: SubmissionResult = {
        success: true,
        timestamp: new Date('2024-01-15T10:30:00Z'),
        confirmationId: 'CONF-12345',
        retryCount: 0,
      };

      const submissionRecord: SubmissionRecord = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' }],
          ['email', { name: 'email', value: 'test@example.com', type: 'text' }],
          ['useCase', { name: 'useCase', value: 'research', type: 'dropdown' }],
          ['description', { name: 'description', value: 'Test description', type: 'text' }],
        ]),
        metadata: {
          source: 'cli',
        },
      };

      await resultStore.saveResult(submissionResult, submissionRecord);

      const resultFilePath = resultStore.getResultFilePath();
      const fileContent = fs.readFileSync(resultFilePath, 'utf-8');
      const results = JSON.parse(fileContent);

      expect(results).toHaveLength(1);
      expect(results[0].inputData).toEqual({
        companyName: 'Acme Corp',
        email: 'test@example.com',
        useCase: 'research',
        description: 'Test description',
      });
    });
  });

  describe('getResultFilePath', () => {
    it('should return correct result file path', () => {
      const resultFilePath = resultStore.getResultFilePath();
      expect(resultFilePath).toBe(path.join(tempDir, 'results.json'));
    });

    it('should use configuration output directory', () => {
      const customConfig = {
        ...config,
        outputDirectory: '/custom/output/path',
      };
      const customResultStore = new ResultStore(customConfig);
      const resultFilePath = customResultStore.getResultFilePath();
      expect(resultFilePath).toBe(path.join('/custom/output/path', 'results.json'));
    });

    it('should handle macOS-style paths correctly', () => {
      const macConfig = {
        ...config,
        outputDirectory: '/Users/testuser/Documents/results',
      };
      const macResultStore = new ResultStore(macConfig);
      const resultFilePath = macResultStore.getResultFilePath();
      expect(resultFilePath).toBe('/Users/testuser/Documents/results/results.json');
    });

    it('should handle relative paths correctly', () => {
      const relativeConfig = {
        ...config,
        outputDirectory: './output/results',
      };
      const relativeResultStore = new ResultStore(relativeConfig);
      const resultFilePath = relativeResultStore.getResultFilePath();
      expect(resultFilePath).toBe(path.join('./output/results', 'results.json'));
    });

    it('should handle tilde home directory paths on macOS', () => {
      const homeConfig = {
        ...config,
        outputDirectory: '~/Documents/results',
      };
      const homeResultStore = new ResultStore(homeConfig);
      const resultFilePath = homeResultStore.getResultFilePath();
      
      // Verify tilde is expanded to actual home directory
      const expectedPath = path.join(os.homedir(), 'Documents/results', 'results.json');
      expect(resultFilePath).toBe(expectedPath);
      expect(resultFilePath).not.toContain('~');
    });
  });

  describe('macOS file permissions', () => {
    it('should create result files with appropriate permissions on macOS', async () => {
      const submissionResult: SubmissionResult = {
        success: true,
        timestamp: new Date('2024-01-15T10:30:00Z'),
        confirmationId: 'CONF-12345',
        retryCount: 0,
      };

      const submissionRecord: SubmissionRecord = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' }],
        ]),
        metadata: {
          source: 'cli',
        },
      };

      await resultStore.saveResult(submissionResult, submissionRecord);

      const resultFilePath = resultStore.getResultFilePath();
      const stats = fs.statSync(resultFilePath);

      // Verify file is readable and writable by owner
      // On Unix-like systems (including macOS), check file mode
      if (process.platform !== 'win32') {
        const mode = stats.mode & 0o777;
        // File should be readable and writable by owner (at minimum 0o600)
        expect(mode & 0o600).toBe(0o600);
      }
    });

    it('should create output directory with appropriate permissions on macOS', async () => {
      const submissionResult: SubmissionResult = {
        success: true,
        timestamp: new Date('2024-01-15T10:30:00Z'),
        confirmationId: 'CONF-12345',
        retryCount: 0,
      };

      const submissionRecord: SubmissionRecord = {
        fields: new Map([
          ['companyName', { name: 'companyName', value: 'Acme Corp', type: 'text' }],
        ]),
        metadata: {
          source: 'cli',
        },
      };

      await resultStore.saveResult(submissionResult, submissionRecord);

      const dirStats = fs.statSync(tempDir);

      // Verify directory is readable, writable, and executable by owner
      if (process.platform !== 'win32') {
        const mode = dirStats.mode & 0o777;
        // Directory should have at least owner read, write, execute (0o700)
        expect(mode & 0o700).toBe(0o700);
      }
    });
  });
});
