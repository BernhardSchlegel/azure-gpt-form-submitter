import { Logger } from '../src/utils/Logger';
import * as fs from 'fs';
import * as path from 'path';

describe('Logger', () => {
  const testLogDir = './test-logs';
  const testLogFile = path.join(testLogDir, 'test.log');

  beforeEach(() => {
    // Clean up test log directory before each test
    if (fs.existsSync(testLogDir)) {
      fs.rmSync(testLogDir, { recursive: true, force: true });
    }
  });

  afterEach(() => {
    // Clean up test log directory after each test
    if (fs.existsSync(testLogDir)) {
      fs.rmSync(testLogDir, { recursive: true, force: true });
    }
  });

  describe('initialization', () => {
    it('should create log directory if it does not exist', () => {
      new Logger('info', testLogFile);
      expect(fs.existsSync(testLogDir)).toBe(true);
    });

    it('should set default log level to info', () => {
      const logger = new Logger();
      expect(logger.getLogLevel()).toBe('info');
    });

    it('should accept custom log level', () => {
      const logger = new Logger('debug', testLogFile);
      expect(logger.getLogLevel()).toBe('debug');
    });
  });

  describe('log level filtering', () => {
    it('should log messages at or above the configured level', () => {
      const logger = new Logger('warn', testLogFile);
      
      logger.debug('debug message');
      logger.info('info message');
      logger.warn('warn message');
      logger.error('error message');

      const logContent = fs.readFileSync(testLogFile, 'utf-8');
      expect(logContent).not.toContain('debug message');
      expect(logContent).not.toContain('info message');
      expect(logContent).toContain('warn message');
      expect(logContent).toContain('error message');
    });

    it('should log all messages when level is debug', () => {
      const logger = new Logger('debug', testLogFile);
      
      logger.debug('debug message');
      logger.info('info message');
      logger.warn('warn message');
      logger.error('error message');

      const logContent = fs.readFileSync(testLogFile, 'utf-8');
      expect(logContent).toContain('debug message');
      expect(logContent).toContain('info message');
      expect(logContent).toContain('warn message');
      expect(logContent).toContain('error message');
    });
  });

  describe('message formatting', () => {
    it('should include timestamp in log messages', () => {
      const logger = new Logger('info', testLogFile);
      logger.info('test message');

      const logContent = fs.readFileSync(testLogFile, 'utf-8');
      // Check for ISO timestamp format
      expect(logContent).toMatch(/\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\]/);
    });

    it('should include log level in messages', () => {
      const logger = new Logger('info', testLogFile);
      logger.info('info message');
      logger.warn('warn message');
      logger.error('error message');

      const logContent = fs.readFileSync(testLogFile, 'utf-8');
      expect(logContent).toContain('[INFO ]');
      expect(logContent).toContain('[WARN ]');
      expect(logContent).toContain('[ERROR]');
    });

    it('should include context when provided', () => {
      const logger = new Logger('info', testLogFile);
      logger.info('test message', { userId: '123', action: 'submit' });

      const logContent = fs.readFileSync(testLogFile, 'utf-8');
      expect(logContent).toContain('test message');
      expect(logContent).toContain('"userId":"123"');
      expect(logContent).toContain('"action":"submit"');
    });

    it('should not include context when not provided', () => {
      const logger = new Logger('info', testLogFile);
      logger.info('test message');

      const logContent = fs.readFileSync(testLogFile, 'utf-8');
      expect(logContent).toContain('test message');
      expect(logContent).not.toContain('{}');
    });
  });

  describe('file writing', () => {
    it('should write messages to log file', () => {
      const logger = new Logger('info', testLogFile);
      logger.info('test message');

      expect(fs.existsSync(testLogFile)).toBe(true);
      const logContent = fs.readFileSync(testLogFile, 'utf-8');
      expect(logContent).toContain('test message');
    });

    it('should append messages without overwriting', () => {
      const logger = new Logger('info', testLogFile);
      logger.info('first message');
      logger.info('second message');

      const logContent = fs.readFileSync(testLogFile, 'utf-8');
      expect(logContent).toContain('first message');
      expect(logContent).toContain('second message');
    });
  });

  describe('error logging', () => {
    it('should write error messages to both console and file', () => {
      const logger = new Logger('error', testLogFile);
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      logger.error('error message', { code: 'ERR001' });

      expect(consoleSpy).toHaveBeenCalled();
      const logContent = fs.readFileSync(testLogFile, 'utf-8');
      expect(logContent).toContain('error message');
      expect(logContent).toContain('"code":"ERR001"');

      consoleSpy.mockRestore();
    });
  });

  describe('setLogLevel', () => {
    it('should update the log level dynamically', () => {
      const logger = new Logger('info', testLogFile);
      expect(logger.getLogLevel()).toBe('info');

      logger.setLogLevel('debug');
      expect(logger.getLogLevel()).toBe('debug');

      logger.debug('debug message');
      const logContent = fs.readFileSync(testLogFile, 'utf-8');
      expect(logContent).toContain('debug message');
    });
  });
});
