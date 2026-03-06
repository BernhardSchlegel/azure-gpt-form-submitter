import { Config } from '../types';
import * as fs from 'fs';
import * as path from 'path';

/**
 * ConfigManager handles loading and merging configuration from files and CLI arguments
 * Requirements: 10.1, 10.2, 10.3, 10.4, 10.5
 */
export class ConfigManager {
  private configFilePath: string;

  constructor(configFilePath: string = 'config.json') {
    this.configFilePath = configFilePath;
  }

  /**
   * Load configuration from file or return defaults
   * Requirements: 10.1, 10.2, 10.4
   */
  loadConfig(): Config {
    // Try to load config file if it exists
    if (fs.existsSync(this.configFilePath)) {
      try {
        const fileContent = fs.readFileSync(this.configFilePath, 'utf-8');
        const fileConfig = JSON.parse(fileContent);
        
        // Validate the loaded configuration
        const validationErrors = this.validateConfig(fileConfig);
        if (validationErrors.length > 0) {
          console.error('Configuration validation errors:');
          validationErrors.forEach(error => console.error(`  - ${error}`));
          throw new Error('Invalid configuration file');
        }

        // Merge with defaults to ensure all required fields exist
        return this.mergeWithDefaults(fileConfig);
      } catch (error) {
        if (error instanceof SyntaxError) {
          throw new Error(`Failed to parse configuration file: ${error.message}`);
        }
        throw error;
      }
    }

    // Return default configuration if no file exists
    return this.getDefaultConfig();
  }

  /**
   * Get default configuration values
   * Requirements: 10.4
   */
  private getDefaultConfig(): Config {
    return {
      formUrl: 'https://example.com/azure-openai-form',
      timeouts: {
        pageLoad: 30000,
        submission: 30000,
        fieldInteraction: 5000,
      },
      outputDirectory: './results',
      browserOptions: {
        headless: true,
        slowMo: 0,
        viewport: {
          width: 1280,
          height: 720,
        },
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
  }

  /**
   * Merge file configuration with defaults
   */
  private mergeWithDefaults(fileConfig: Partial<Config>): Config {
    const defaults = this.getDefaultConfig();
    
    return {
      formUrl: fileConfig.formUrl ?? defaults.formUrl,
      timeouts: {
        pageLoad: fileConfig.timeouts?.pageLoad ?? defaults.timeouts.pageLoad,
        submission: fileConfig.timeouts?.submission ?? defaults.timeouts.submission,
        fieldInteraction: fileConfig.timeouts?.fieldInteraction ?? defaults.timeouts.fieldInteraction,
      },
      outputDirectory: fileConfig.outputDirectory ?? defaults.outputDirectory,
      browserOptions: {
        headless: fileConfig.browserOptions?.headless ?? defaults.browserOptions.headless,
        slowMo: fileConfig.browserOptions?.slowMo ?? defaults.browserOptions.slowMo,
        viewport: {
          width: fileConfig.browserOptions?.viewport?.width ?? defaults.browserOptions.viewport.width,
          height: fileConfig.browserOptions?.viewport?.height ?? defaults.browserOptions.viewport.height,
        },
      },
      retryPolicy: {
        maxRetries: fileConfig.retryPolicy?.maxRetries ?? defaults.retryPolicy.maxRetries,
        retryDelay: fileConfig.retryPolicy?.retryDelay ?? defaults.retryPolicy.retryDelay,
      },
      logging: {
        level: fileConfig.logging?.level ?? defaults.logging.level,
        logFile: fileConfig.logging?.logFile ?? defaults.logging.logFile,
      },
      pauseAfterSubmit: fileConfig.pauseAfterSubmit ?? defaults.pauseAfterSubmit,
    };
  }

  /**
   * Merge configuration with CLI arguments (CLI args take precedence)
   * Requirements: 10.3
   */
  mergeWithCliArgs(config: Config, cliArgs: Partial<Config>): Config {
    return {
      formUrl: cliArgs.formUrl ?? config.formUrl,
      timeouts: {
        pageLoad: cliArgs.timeouts?.pageLoad ?? config.timeouts.pageLoad,
        submission: cliArgs.timeouts?.submission ?? config.timeouts.submission,
        fieldInteraction: cliArgs.timeouts?.fieldInteraction ?? config.timeouts.fieldInteraction,
      },
      outputDirectory: cliArgs.outputDirectory ?? config.outputDirectory,
      browserOptions: {
        headless: cliArgs.browserOptions?.headless ?? config.browserOptions.headless,
        slowMo: cliArgs.browserOptions?.slowMo ?? config.browserOptions.slowMo,
        viewport: {
          width: cliArgs.browserOptions?.viewport?.width ?? config.browserOptions.viewport.width,
          height: cliArgs.browserOptions?.viewport?.height ?? config.browserOptions.viewport.height,
        },
      },
      retryPolicy: {
        maxRetries: cliArgs.retryPolicy?.maxRetries ?? config.retryPolicy.maxRetries,
        retryDelay: cliArgs.retryPolicy?.retryDelay ?? config.retryPolicy.retryDelay,
      },
      logging: {
        level: cliArgs.logging?.level ?? config.logging.level,
        logFile: cliArgs.logging?.logFile ?? config.logging.logFile,
      },
      pauseAfterSubmit: cliArgs.pauseAfterSubmit ?? config.pauseAfterSubmit,
    };
  }

  /**
   * Validate configuration values
   * Requirements: 10.5
   */
  private validateConfig(config: any): string[] {
    const errors: string[] = [];

    // Validate formUrl
    if (config.formUrl !== undefined) {
      if (typeof config.formUrl !== 'string' || config.formUrl.trim() === '') {
        errors.push('formUrl must be a non-empty string');
      } else if (!config.formUrl.startsWith('http://') && !config.formUrl.startsWith('https://')) {
        errors.push('formUrl must be a valid HTTP or HTTPS URL');
      }
    }

    // Validate timeouts
    if (config.timeouts !== undefined) {
      if (typeof config.timeouts !== 'object') {
        errors.push('timeouts must be an object');
      } else {
        if (config.timeouts.pageLoad !== undefined && (typeof config.timeouts.pageLoad !== 'number' || config.timeouts.pageLoad <= 0)) {
          errors.push('timeouts.pageLoad must be a positive number');
        }
        if (config.timeouts.submission !== undefined && (typeof config.timeouts.submission !== 'number' || config.timeouts.submission <= 0)) {
          errors.push('timeouts.submission must be a positive number');
        }
        if (config.timeouts.fieldInteraction !== undefined && (typeof config.timeouts.fieldInteraction !== 'number' || config.timeouts.fieldInteraction <= 0)) {
          errors.push('timeouts.fieldInteraction must be a positive number');
        }
      }
    }

    // Validate outputDirectory
    if (config.outputDirectory !== undefined && typeof config.outputDirectory !== 'string') {
      errors.push('outputDirectory must be a string');
    }

    // Validate browserOptions
    if (config.browserOptions !== undefined) {
      if (typeof config.browserOptions !== 'object') {
        errors.push('browserOptions must be an object');
      } else {
        if (config.browserOptions.headless !== undefined && typeof config.browserOptions.headless !== 'boolean') {
          errors.push('browserOptions.headless must be a boolean');
        }
        if (config.browserOptions.slowMo !== undefined && (typeof config.browserOptions.slowMo !== 'number' || config.browserOptions.slowMo < 0)) {
          errors.push('browserOptions.slowMo must be a non-negative number');
        }
        if (config.browserOptions.viewport !== undefined) {
          if (typeof config.browserOptions.viewport !== 'object') {
            errors.push('browserOptions.viewport must be an object');
          } else {
            if (config.browserOptions.viewport.width !== undefined && (typeof config.browserOptions.viewport.width !== 'number' || config.browserOptions.viewport.width <= 0)) {
              errors.push('browserOptions.viewport.width must be a positive number');
            }
            if (config.browserOptions.viewport.height !== undefined && (typeof config.browserOptions.viewport.height !== 'number' || config.browserOptions.viewport.height <= 0)) {
              errors.push('browserOptions.viewport.height must be a positive number');
            }
          }
        }
      }
    }

    // Validate retryPolicy
    if (config.retryPolicy !== undefined) {
      if (typeof config.retryPolicy !== 'object') {
        errors.push('retryPolicy must be an object');
      } else {
        if (config.retryPolicy.maxRetries !== undefined && (typeof config.retryPolicy.maxRetries !== 'number' || config.retryPolicy.maxRetries < 0 || !Number.isInteger(config.retryPolicy.maxRetries))) {
          errors.push('retryPolicy.maxRetries must be a non-negative integer');
        }
        if (config.retryPolicy.retryDelay !== undefined && (typeof config.retryPolicy.retryDelay !== 'number' || config.retryPolicy.retryDelay < 0)) {
          errors.push('retryPolicy.retryDelay must be a non-negative number');
        }
      }
    }

    // Validate logging
    if (config.logging !== undefined) {
      if (typeof config.logging !== 'object') {
        errors.push('logging must be an object');
      } else {
        if (config.logging.level !== undefined) {
          const validLevels = ['debug', 'info', 'warn', 'error'];
          if (!validLevels.includes(config.logging.level)) {
            errors.push(`logging.level must be one of: ${validLevels.join(', ')}`);
          }
        }
        if (config.logging.logFile !== undefined && typeof config.logging.logFile !== 'string') {
          errors.push('logging.logFile must be a string');
        }
      }
    }

    return errors;
  }
}
