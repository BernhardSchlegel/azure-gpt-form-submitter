import * as fs from 'fs';
import * as path from 'path';

/**
 * Log levels supported by the Logger
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Logger utility class for writing logs to console and file
 * Requirements: 5.5, 10.2
 */
export class Logger {
  private logLevel: LogLevel;
  private logFilePath: string;
  private logLevelPriority: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
  };

  constructor(logLevel: LogLevel = 'info', logFilePath: string = './logs/app.log') {
    this.logLevel = logLevel;
    this.logFilePath = logFilePath;
    this.ensureLogDirectoryExists();
  }

  /**
   * Ensure the log directory exists
   */
  private ensureLogDirectoryExists(): void {
    const logDir = path.dirname(this.logFilePath);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
  }

  /**
   * Check if a message should be logged based on current log level
   */
  private shouldLog(level: LogLevel): boolean {
    return this.logLevelPriority[level] >= this.logLevelPriority[this.logLevel];
  }

  /**
   * Format a log message with timestamp and context
   */
  private formatMessage(level: LogLevel, message: string, context?: Record<string, any>): string {
    const timestamp = new Date().toISOString();
    const levelStr = level.toUpperCase().padEnd(5);
    let formattedMessage = `[${timestamp}] [${levelStr}] ${message}`;
    
    if (context && Object.keys(context).length > 0) {
      formattedMessage += ` ${JSON.stringify(context)}`;
    }
    
    return formattedMessage;
  }

  /**
   * Write a message to the log file
   */
  private writeToFile(message: string): void {
    try {
      fs.appendFileSync(this.logFilePath, message + '\n', 'utf-8');
    } catch (error) {
      // If we can't write to the log file, at least output to console
      console.error('Failed to write to log file:', error);
    }
  }

  /**
   * Log a debug message
   */
  debug(message: string, context?: Record<string, any>): void {
    if (!this.shouldLog('debug')) return;
    
    const formattedMessage = this.formatMessage('debug', message, context);
    console.debug(formattedMessage);
    this.writeToFile(formattedMessage);
  }

  /**
   * Log an info message
   */
  info(message: string, context?: Record<string, any>): void {
    if (!this.shouldLog('info')) return;
    
    const formattedMessage = this.formatMessage('info', message, context);
    console.info(formattedMessage);
    this.writeToFile(formattedMessage);
  }

  /**
   * Log a warning message
   */
  warn(message: string, context?: Record<string, any>): void {
    if (!this.shouldLog('warn')) return;
    
    const formattedMessage = this.formatMessage('warn', message, context);
    console.warn(formattedMessage);
    this.writeToFile(formattedMessage);
  }

  /**
   * Log an error message
   * Requirements: 5.5 - Write all error messages to both console and log file
   */
  error(message: string, context?: Record<string, any>): void {
    if (!this.shouldLog('error')) return;
    
    const formattedMessage = this.formatMessage('error', message, context);
    console.error(formattedMessage);
    this.writeToFile(formattedMessage);
  }

  /**
   * Update the log level
   */
  setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }

  /**
   * Get the current log level
   */
  getLogLevel(): LogLevel {
    return this.logLevel;
  }

  /**
   * Get the log file path
   */
  getLogFilePath(): string {
    return this.logFilePath;
  }
}
