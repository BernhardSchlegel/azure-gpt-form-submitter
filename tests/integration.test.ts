import { ConfigManager } from '../src/components/ConfigManager';
import { InputParser } from '../src/components/InputParser';
import { ResultStore } from '../src/components/ResultStore';
import { FormFieldDefinition } from '../src/types';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Integration tests to verify all components work together
 * Requirements: 11.1 - Wire all components together in main application
 */

describe('Integration Tests', () => {
  const testOutputDir = './test-results';
  const testConfigPath = './test-config.json';

  // Form field definitions used in the main application
  const formFieldDefinitions: FormFieldDefinition[] = [
    {
      identifier: 'companyName',
      name: 'Company Name',
      type: 'text',
      required: true,
    },
    {
      identifier: 'email',
      name: 'Email',
      type: 'email',
      required: true,
    },
    {
      identifier: 'useCase',
      name: 'Use Case',
      type: 'textarea',
      required: true,
    },
  ];

  beforeAll(() => {
    // Create test configuration file
    const testConfig = {
      formUrl: 'https://example.com/test-form',
      timeouts: {
        pageLoad: 30000,
        submission: 30000,
        fieldInteraction: 5000,
      },
      outputDirectory: testOutputDir,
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
        level: 'info' as const,
        logFile: './test-logs/app.log',
      },
    };

    fs.writeFileSync(testConfigPath, JSON.stringify(testConfig, null, 2));
  });

  afterAll(() => {
    // Cleanup test files
    if (fs.existsSync(testConfigPath)) {
      fs.unlinkSync(testConfigPath);
    }
    if (fs.existsSync(testOutputDir)) {
      fs.rmSync(testOutputDir, { recursive: true, force: true });
    }
  });

  describe('Component Integration', () => {
    test('ConfigManager loads configuration correctly', () => {
      const configManager = new ConfigManager(testConfigPath);
      const config = configManager.loadConfig();

      expect(config.formUrl).toBe('https://example.com/test-form');
      expect(config.outputDirectory).toBe(testOutputDir);
      expect(config.timeouts.submission).toBe(30000);
      expect(config.browserOptions.headless).toBe(true);
    });

    test('InputParser parses CLI arguments correctly', () => {
      const inputParser = new InputParser(formFieldDefinitions);
      const args = [
        '--companyName',
        'Test Company',
        '--email',
        'test@example.com',
        '--useCase',
        'Testing the integration',
      ];

      const record = inputParser.parseCliArgs(args);

      expect(record.fields.size).toBe(3);
      expect(record.fields.get('Company Name')?.value).toBe('Test Company');
      expect(record.fields.get('Email')?.value).toBe('test@example.com');
      expect(record.fields.get('Use Case')?.value).toBe('Testing the integration');
      expect(record.metadata?.source).toBe('cli');
    });

    test('ResultStore saves results with correct configuration', async () => {
      const configManager = new ConfigManager(testConfigPath);
      const config = configManager.loadConfig();
      const resultStore = new ResultStore(config);

      const submissionResult = {
        success: true,
        timestamp: new Date(),
        confirmationId: 'TEST-123',
        retryCount: 0,
      };

      const submissionRecord = {
        fields: new Map([
          ['Company Name', { name: 'Company Name', value: 'Test Company', type: 'text' as const }],
          ['Email', { name: 'Email', value: 'test@example.com', type: 'text' as const }],
        ]),
        metadata: {
          source: 'cli' as const,
        },
      };

      await resultStore.saveResult(submissionResult, submissionRecord);

      const resultFilePath = resultStore.getResultFilePath();
      expect(fs.existsSync(resultFilePath)).toBe(true);

      const results = JSON.parse(fs.readFileSync(resultFilePath, 'utf-8'));
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBe(1);
      expect(results[0].outcome.success).toBe(true);
      expect(results[0].outcome.confirmationId).toBe('TEST-123');
    });

    test('Configuration flows correctly to all components', () => {
      const configManager = new ConfigManager(testConfigPath);
      const config = configManager.loadConfig();

      // Verify ConfigManager provides correct config
      expect(config.formUrl).toBeDefined();
      expect(config.outputDirectory).toBeDefined();

      // Verify ResultStore receives correct config
      const resultStore = new ResultStore(config);
      const resultPath = resultStore.getResultFilePath();
      expect(resultPath).toContain('test-results');

      // Verify InputParser can be initialized with form definitions
      const inputParser = new InputParser(formFieldDefinitions);
      expect(inputParser).toBeDefined();
    });

    test('Error propagation works through validation', () => {
      const inputParser = new InputParser(formFieldDefinitions);

      // Missing required field should throw error
      const invalidArgs = ['--companyName', 'Test Company'];

      expect(() => {
        inputParser.parseCliArgs(invalidArgs);
      }).toThrow(/Missing required parameters/);
    });

    test('CLI argument override works correctly', () => {
      const configManager = new ConfigManager(testConfigPath);
      let config = configManager.loadConfig();

      // Original config
      expect(config.formUrl).toBe('https://example.com/test-form');

      // Override with CLI args
      const cliOverrides = {
        formUrl: 'https://example.com/override-form',
        timeouts: {
          submission: 60000,
        },
      };

      config = configManager.mergeWithCliArgs(config, cliOverrides as any);

      expect(config.formUrl).toBe('https://example.com/override-form');
      expect(config.timeouts.submission).toBe(60000);
      // Other values should remain unchanged
      expect(config.timeouts.pageLoad).toBe(30000);
    });

    test('CSV parsing integrates with validation', () => {
      const inputParser = new InputParser(formFieldDefinitions);
      const csvPath = path.join(testOutputDir, 'test.csv');

      // Create test CSV file
      fs.mkdirSync(testOutputDir, { recursive: true });
      const csvContent = `companyName,email,useCase
Company A,test1@example.com,Use case 1
Company B,test2@example.com,Use case 2`;
      fs.writeFileSync(csvPath, csvContent);

      const records = inputParser.parseCsvFile(csvPath);

      expect(records.length).toBe(2);
      expect(records[0].fields.get('Company Name')?.value).toBe('Company A');
      expect(records[1].fields.get('Company Name')?.value).toBe('Company B');
      expect(records[0].metadata?.source).toBe('csv');
      expect(records[0].metadata?.rowNumber).toBe(2);
      expect(records[1].metadata?.rowNumber).toBe(3);
    });
  });

  describe('Dependency Injection', () => {
    test('All components can be instantiated with proper dependencies', () => {
      // ConfigManager - no dependencies
      const configManager = new ConfigManager(testConfigPath);
      expect(configManager).toBeDefined();

      // Load config
      const config = configManager.loadConfig();
      expect(config).toBeDefined();

      // InputParser - requires form field definitions
      const inputParser = new InputParser(formFieldDefinitions);
      expect(inputParser).toBeDefined();

      // ResultStore - requires config
      const resultStore = new ResultStore(config);
      expect(resultStore).toBeDefined();

      // FormAutomator would require config (not testing browser initialization here)
      // const formAutomator = new FormAutomator(config);
      // expect(formAutomator).toBeDefined();
    });

    test('Components maintain proper separation of concerns', () => {
      const configManager = new ConfigManager(testConfigPath);
      const config = configManager.loadConfig();

      // ConfigManager only handles configuration
      expect(typeof configManager.loadConfig).toBe('function');
      expect(typeof configManager.mergeWithCliArgs).toBe('function');

      // InputParser only handles input parsing
      const inputParser = new InputParser(formFieldDefinitions);
      expect(typeof inputParser.parseCliArgs).toBe('function');
      expect(typeof inputParser.parseCsvFile).toBe('function');
      expect(typeof inputParser.validateRecord).toBe('function');

      // ResultStore only handles result storage
      const resultStore = new ResultStore(config);
      expect(typeof resultStore.saveResult).toBe('function');
      expect(typeof resultStore.getResultFilePath).toBe('function');
    });
  });
});
