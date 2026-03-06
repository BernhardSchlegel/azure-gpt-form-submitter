# Logger Usage Guide

The Logger utility provides a consistent way to log messages to both console and file with configurable log levels and timestamps.

## Basic Usage

```typescript
import { Logger } from './utils/Logger';

// Create a logger instance with default settings (info level, ./logs/app.log)
const logger = new Logger();

// Log messages at different levels
logger.debug('Debug message');
logger.info('Info message');
logger.warn('Warning message');
logger.error('Error message');
```

## Configuration

### Using with ConfigManager

```typescript
import { ConfigManager } from './components/ConfigManager';
import { Logger } from './utils/Logger';

// Load configuration
const configManager = new ConfigManager('config.json');
const config = configManager.loadConfig();

// Create logger with configuration
const logger = new Logger(config.logging.level, config.logging.logFile);
```

### Custom Configuration

```typescript
// Create logger with custom log level and file path
const logger = new Logger('debug', './logs/custom.log');
```

## Log Levels

The Logger supports four log levels in order of priority:
- `debug`: Detailed debugging information
- `info`: General informational messages
- `warn`: Warning messages
- `error`: Error messages

Messages are only logged if they meet or exceed the configured log level. For example, if the log level is set to `warn`, only `warn` and `error` messages will be logged.

## Adding Context

You can add contextual information to log messages:

```typescript
logger.info('User logged in', { userId: '123', username: 'john' });
logger.error('Form submission failed', { 
  formId: 'azure-openai',
  error: 'Timeout',
  retryCount: 3 
});
```

Context is automatically serialized to JSON and appended to the log message.

## Message Format

Log messages are formatted with:
- ISO 8601 timestamp
- Log level (padded to 5 characters)
- Message text
- Optional context (as JSON)

Example output:
```
[2026-03-02T11:53:12.142Z] [INFO ] User logged in {"userId":"123","username":"john"}
[2026-03-02T11:53:15.234Z] [ERROR] Form submission failed {"formId":"azure-openai","error":"Timeout","retryCount":3}
```

## Dynamic Log Level Changes

You can change the log level at runtime:

```typescript
const logger = new Logger('info');

logger.debug('This will not be logged');

logger.setLogLevel('debug');
logger.debug('This will be logged');
```

## Integration Example

Here's how to integrate the Logger into the main CLI application:

```typescript
import { Logger } from './utils/Logger';
import { ConfigManager } from './components/ConfigManager';

// Load configuration
const configManager = new ConfigManager('config.json');
const config = configManager.loadConfig();

// Create logger
const logger = new Logger(config.logging.level, config.logging.logFile);

// Use throughout the application
logger.info('Starting form submission');

try {
  // ... form submission logic ...
  logger.info('Form submitted successfully', { confirmationId: '12345' });
} catch (error) {
  logger.error('Form submission failed', { 
    error: error instanceof Error ? error.message : String(error) 
  });
}
```

## Requirements Satisfied

- **Requirement 5.5**: All error messages are written to both console output and log file
- **Requirement 10.2**: Log levels and log file paths are configurable via the configuration system
- Messages include timestamps and context for better debugging
- Log directory is automatically created if it doesn't exist
