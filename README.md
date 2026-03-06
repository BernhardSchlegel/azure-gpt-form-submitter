# Azure OpenAI Form Automation CLI Tool

A command-line tool for automating submissions to the Azure OpenAI Services Limited Access Application form.

## Features

- Single submission via CLI parameters
- Batch submission via CSV file
- Browser automation for dynamic form interaction
- Result persistence in JSON format
- Comprehensive error handling and retry logic
- macOS compatible

## Installation

```bash
npm install
npm run build
```

## Usage

### Single Submission
```bash
azure-form --field1 value1 --field2 value2 ...
```

### Batch Submission
```bash
azure-form --csv path/to/file.csv
```

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Run tests
npm test

# Lint
npm run lint

# Format code
npm run format
```

## License

MIT
