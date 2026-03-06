import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { Config, SubmissionRecord, SubmissionResult, FieldValue } from '../types';

/**
 * FormAutomator handles browser automation for form submission
 * Requirements: 3.1, 6.2, 10.2
 */
export class FormAutomator {
  private config: Config;
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;

  constructor(config: Config) {
    this.config = config;
  }

  /**
   * Initialize the browser and set up the browser context
   * Requirements: 3.1, 6.2, 10.2
   */
  async initialize(): Promise<void> {
    try {
      // Launch headless browser with configuration options
      this.browser = await chromium.launch({
        headless: this.config.browserOptions.headless,
        slowMo: this.config.browserOptions.slowMo,
      });

      // Create browser context with viewport configuration
      this.context = await this.browser.newContext({
        viewport: {
          width: this.config.browserOptions.viewport.width,
          height: this.config.browserOptions.viewport.height,
        },
      });

      // Create a new page
      this.page = await this.context.newPage();
    } catch (error) {
      throw new Error(
        `Failed to initialize browser: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Submit a form with the provided submission record
   * Requirements: 3.2, 3.4, 3.5, 3.6, 3.7, 5.3, 3.8
   */
  async submitForm(record: SubmissionRecord): Promise<SubmissionResult> {
    const startTime = Date.now();
    let retryCount = 0;

    try {
      // Navigate to form and wait for it to load
      await this.navigateToForm(retryCount);

      // Populate form fields
      await this.populateFormFields(record);

      // Submit the form and wait for response
      const confirmationId = await this.submitFormAndWaitForResponse();

      // Pause after submission if configured (for visual verification)
      console.log(`DEBUG: pauseAfterSubmit config value: ${this.config.pauseAfterSubmit}`);
      if (this.config.pauseAfterSubmit && this.config.pauseAfterSubmit > 0) {
        console.log(`\n⏸️  Pausing for ${this.config.pauseAfterSubmit / 1000} seconds after submission for visual verification...`);
        console.log(`   You should now see the "Thank you for your submission" page.`);
        await this.page!.waitForTimeout(this.config.pauseAfterSubmit);
        console.log('✓ Continuing with cleanup...\n');
      } else {
        console.log('DEBUG: No pause configured or pause is 0');
      }

      // Return successful result
      return {
        success: true,
        timestamp: new Date(),
        confirmationId,
        retryCount,
      };
    } catch (error) {
      // Capture screenshot on error for debugging
      await this.captureErrorScreenshot(error);

      // Log the error with details
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`Form submission failed: ${errorMessage}`);

      return {
        success: false,
        timestamp: new Date(),
        error: {
          message: errorMessage,
          code: 'SUBMISSION_FAILED',
        },
        retryCount,
      };
    } finally {
      // Always cleanup browser resources after submission completes or fails
      // Requirement 3.8: Close browser instance after submission completes or fails
      await this.cleanup();
    }
  }

  /**
   * Navigate to the form URL and wait for page to load completely
   * Implements retry logic for page load failures
   * Requirements: 3.2, 3.3, 5.1
   */
  private async navigateToForm(retryCount: number): Promise<void> {
    if (!this.page) {
      throw new Error('Browser not initialized. Call initialize() first.');
    }

    const maxRetries = this.config.retryPolicy.maxRetries;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        // Navigate to the form URL
        const response = await this.page.goto(this.config.formUrl, {
          timeout: this.config.timeouts.pageLoad,
          waitUntil: 'networkidle', // Wait for network to be idle (no more than 2 connections for at least 500ms)
        });

        // Check if navigation was successful
        if (!response) {
          throw new Error('Navigation failed: no response received');
        }

        const status = response.status();
        if (status >= 400) {
          throw new Error(`Page load failed with HTTP status code: ${status}`);
        }

        // Wait for dynamic JavaScript content to render
        // Wait for the page to be fully loaded and interactive
        await this.page.waitForLoadState('domcontentloaded');
        
        // Additional wait to ensure dynamic content has rendered
        // For Microsoft Dynamics 365 forms, we need to wait for the form container to appear
        console.log('Waiting for form to render...');
        
        // Try to wait for common form container elements
        try {
          await this.page.waitForSelector('form, [role="form"], .question-container, input[type="text"]', {
            timeout: 10000,
            state: 'visible',
          });
          console.log('Form container detected');
        } catch (error) {
          console.warn('Could not detect form container, continuing anyway');
        }
        
        // Additional wait for any animations or dynamic loading
        await this.page.waitForTimeout(2000);

        // Successfully loaded
        console.log('Page loaded successfully');
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        if (attempt < maxRetries) {
          // Log retry attempt and wait before retrying
          console.warn(
            `Page load failed (attempt ${attempt + 1}/${maxRetries + 1}): ${lastError.message}. Retrying in ${this.config.retryPolicy.retryDelay}ms...`
          );
          await this.page.waitForTimeout(this.config.retryPolicy.retryDelay);
        }
      }
    }

    // All retries exhausted
    throw new Error(
      `Failed to load form page after ${maxRetries + 1} attempts. Last error: ${lastError?.message}`
    );
  }

  /**
   * Populate all form fields from the submission record
   * Requirements: 3.4, 8.4, 8.5, 5.2
   */
  private async populateFormFields(record: SubmissionRecord): Promise<void> {
    if (!this.page) {
      throw new Error('Browser not initialized. Call initialize() first.');
    }

    // First, log all question titles for debugging
    console.log('\n=== FORM QUESTION TITLES ===');
    for (let questionNum = 1; questionNum <= 15; questionNum++) {
      try {
        const questionTitleId = `question${questionNum}-title`;
        const titleElement = await this.page.$(`#${questionTitleId}`);
        if (titleElement) {
          const titleText = await titleElement.textContent();
          console.log(`  ${questionTitleId}: "${titleText}"`);
        }
      } catch (error) {
        // Continue
      }
    }
    console.log('=== END QUESTION TITLES ===\n');

    // Iterate through all fields in the submission record
    for (const [fieldName, fieldValue] of record.fields.entries()) {
      try {
        await this.populateField(fieldName, fieldValue);
      } catch (error) {
        // Requirement 5.2: Log error identifying the missing field and mark submission as failed
        const errorMessage = `Failed to populate field "${fieldName}": ${
          error instanceof Error ? error.message : String(error)
        }`;
        console.error(errorMessage);
        throw new Error(errorMessage);
      }
    }
  }

  /**
   * Populate a single form field based on its type
   * Requirements: 3.4, 8.4, 8.5, 5.2
   */
  private async populateField(fieldName: string, fieldValue: FieldValue): Promise<void> {
    if (!this.page) {
      throw new Error('Browser not initialized. Call initialize() first.');
    }

    // Try to locate the field using various selector strategies
    const selector = await this.locateField(fieldName);

    if (!selector) {
      // Requirement 5.2: Log error identifying the missing field
      throw new Error(`Field "${fieldName}" could not be located on the form`);
    }

    // Wait for the field to exist in the DOM first
    try {
      await this.page.waitForSelector(selector, {
        timeout: this.config.timeouts.fieldInteraction,
        state: 'attached',
      });
    } catch (error) {
      // Requirement 5.2: Log error identifying the missing field
      throw new Error(`Field "${fieldName}" not found in the DOM`);
    }

    // Scroll down the page to ensure field is visible
    // Use a simple approach: scroll down based on field order
    try {
      console.log(`  Scrolling for field "${fieldName}"...`);
      
      // Get current scroll position
      const currentScroll = await this.page.evaluate('window.pageYOffset') as number;
      console.log(`  Current scroll position: ${currentScroll}px`);
      
      // Scroll down 500px from current position
      const newScroll = currentScroll + 500;
      console.log(`  Scrolling to: ${newScroll}px`);
      
      await this.page.evaluate(`window.scrollTo({ top: ${newScroll}, behavior: 'instant' })`);
      
      // Wait for scroll to complete
      await this.page.waitForTimeout(500);
      
      const afterScroll = await this.page.evaluate('window.pageYOffset') as number;
      console.log(`  After scroll position: ${afterScroll}px`);
      
    } catch (error) {
      console.warn(`Warning: Could not scroll for field "${fieldName}": ${error instanceof Error ? error.message : String(error)}`);
    }

    // Now wait for the field to be visible after scrolling
    try {
      await this.page.waitForSelector(selector, {
        timeout: this.config.timeouts.fieldInteraction,
        state: 'visible',
      });
    } catch (error) {
      // Requirement 5.2: Log error identifying the missing field
      throw new Error(`Field "${fieldName}" not visible after scrolling`);
    }

    // Populate based on field type
    try {
      switch (fieldValue.type) {
        case 'text':
          await this.populateTextField(selector, fieldValue.value);
          break;
        case 'dropdown':
          await this.populateDropdown(selector, fieldValue.value);
          break;
        case 'radio':
          await this.populateRadioButton(selector, fieldValue.value);
          break;
        case 'checkbox':
          await this.populateCheckbox(selector, fieldValue.value);
          break;
        default:
          throw new Error(`Unsupported field type: ${fieldValue.type}`);
      }
      
      console.log(`  ✓ Populated field "${fieldName}" with value: ${fieldValue.value}`);
    } catch (error) {
      // Re-throw with field context if not already included
      if (error instanceof Error && !error.message.includes(fieldName)) {
        throw new Error(`Error populating field "${fieldName}": ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Locate a form field using various selector strategies
   * Requirements: 3.4, 5.2
   */
  private async locateField(fieldName: string): Promise<string | null> {
    if (!this.page) {
      return null;
    }

    console.log(`\nLocating field: ${fieldName}`);
    
    // Strategy 1: Try standard attributes first
    const standardSelectors = [
      `[name="${fieldName}"]`,
      `[id="${fieldName}"]`,
      `[data-field="${fieldName}"]`,
      `[aria-label="${fieldName}"]`,
    ];

    for (const selector of standardSelectors) {
      try {
        const element = await this.page.$(selector);
        if (element) {
          console.log(`  ✓ Found using selector: ${selector}`);
          return selector;
        }
      } catch (error) {
        continue;
      }
    }

    // Strategy 2: For Microsoft Dynamics 365 forms with question1-title, question2-title pattern
    // Map our field names to the actual label text on the form
    const labelTextMap: Record<string, string[]> = {
      'firstName': ['first name', 'your first name'],
      'lastName': ['last name', 'your last name'],
      'subscriptionId': ['subscription id', 'azure subscription id'],
      'email': ['company email', 'email address'],
      'companyName': ['company name'],
      'scenario': ['scenario', 'use case'],
      'streetAddress': ['company street address', 'enter company street', 'street address'],
      'city': ['company city', 'enter company city'],
      'zipCode': ['company zip', 'enter company zip'],
      'country': ['company country', 'enter company country'],
      'ownOrganization': ['own organization', 'my own organization'],
      'acknowledgement': ['acknowledge', 'i acknowledge'],
      'survey': ['survey', 'feedback', 'improving our offerings'],
    };

    const possibleLabels = labelTextMap[fieldName] || [fieldName];

    // Find all question title elements and check their text
    for (let questionNum = 1; questionNum <= 15; questionNum++) {
      try {
        const questionTitleId = `question${questionNum}-title`;
        const titleElement = await this.page.$(`#${questionTitleId}`);
        
        if (titleElement) {
          const titleText = await titleElement.textContent();
          
          if (titleText) {
            const normalizedTitle = titleText.toLowerCase().trim();
            
            // Check if any of our possible labels match this title
            for (const label of possibleLabels) {
              if (normalizedTitle.includes(label.toLowerCase())) {
                // Found a match! Now find the input with this aria-labelledby
                const inputSelector = `input[aria-labelledby*="${questionTitleId}"], textarea[aria-labelledby*="${questionTitleId}"]`;
                const inputElement = await this.page.$(inputSelector);
                
                if (inputElement) {
                  console.log(`  ✓ Found via question title: "${titleText}" (${questionTitleId}) -> ${inputSelector}`);
                  return inputSelector;
                }
              }
            }
          }
        }
      } catch (error) {
        continue;
      }
    }

    // Strategy 3: For radio buttons with specific values
    if (fieldName === 'ownOrganization') {
      const radioSelector = `input[type="radio"][value="My own organization"]`;
      const element = await this.page.$(radioSelector);
      if (element) {
        console.log(`  ✓ Found radio button: ${radioSelector}`);
        return radioSelector;
      }
    }

    if (fieldName === 'acknowledgement') {
      const radioSelector = `input[type="radio"][value*="acknowledge"]`;
      const element = await this.page.$(radioSelector);
      if (element) {
        console.log(`  ✓ Found acknowledgement radio: ${radioSelector}`);
        return radioSelector;
      }
    }

    // Log debugging info
    console.log(`  Trying to find field by question order...`);
    try {
      const allInputs = await this.page.$$('input, textarea, select');
      console.log(`  Total input/textarea/select elements found: ${allInputs.length}`);
      
      for (let i = 0; i < Math.min(15, allInputs.length); i++) {
        const input = allInputs[i];
        const tagName = await input.evaluate(el => el.tagName);
        const type = await input.evaluate(el => el.getAttribute('type'));
        const ariaLabelledBy = await input.evaluate(el => el.getAttribute('aria-labelledby'));
        const placeholder = await input.evaluate(el => el.getAttribute('placeholder'));
        const value = await input.evaluate(el => (el as any).value);
        console.log(`  Input ${i + 1}: <${tagName}> type="${type}" aria-labelledby="${ariaLabelledBy}" placeholder="${placeholder}" value="${value}"`);
      }
      
      // Also log the question titles
      console.log(`\n  Question titles found:`);
      for (let questionNum = 1; questionNum <= 15; questionNum++) {
        const questionTitleId = `question${questionNum}-title`;
        const titleElement = await this.page.$(`#${questionTitleId}`);
        if (titleElement) {
          const titleText = await titleElement.textContent();
          console.log(`  ${questionTitleId}: "${titleText}"`);
        }
      }
    } catch (error) {
      console.log(`  Could not enumerate inputs: ${error instanceof Error ? error.message : String(error)}`);
    }

    return null;
  }

  /**
   * Populate a text input field
   * Requirements: 3.4, 8.4
   */
  private async populateTextField(selector: string, value: string): Promise<void> {
    if (!this.page) {
      throw new Error('Browser not initialized');
    }

    // Clear existing value and type new value
    await this.page.fill(selector, value);
  }

  /**
   * Populate a dropdown/select field
   * Requirements: 3.4, 8.4, 8.5
   */
  private async populateDropdown(selector: string, value: string): Promise<void> {
    if (!this.page) {
      throw new Error('Browser not initialized');
    }

    try {
      // Try to select by value, label, or text
      await this.page.selectOption(selector, value);
    } catch (error) {
      // If direct selection fails, try selecting by visible text
      try {
        await this.page.selectOption(selector, { label: value });
      } catch (labelError) {
        throw new Error(
          `Could not select option "${value}" in dropdown. Option may not exist.`
        );
      }
    }
  }

  /**
   * Populate a radio button field
   * Requirements: 3.4, 8.4, 8.5
   */
  private async populateRadioButton(selector: string, value: string): Promise<void> {
    if (!this.page) {
      throw new Error('Browser not initialized');
    }

    // For radio buttons, we need to find the specific radio option with the matching value
    const radioSelector = `${selector}[value="${value}"]`;
    
    try {
      // Check if the specific radio button exists
      const radioButton = await this.page.$(radioSelector);
      if (!radioButton) {
        throw new Error(`Radio button option "${value}" not found`);
      }

      // Click the radio button to select it
      await this.page.check(radioSelector);
    } catch (error) {
      throw new Error(
        `Could not select radio button option "${value}": ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  /**
   * Populate a checkbox field
   * Requirements: 3.4, 8.4
   */
  private async populateCheckbox(selector: string, value: string): Promise<void> {
    if (!this.page) {
      throw new Error('Browser not initialized');
    }

    // Checkbox value should be 'true', 'false', 'yes', 'no', '1', '0', 'checked', 'unchecked'
    const shouldCheck = ['true', 'yes', '1', 'checked'].includes(value.toLowerCase());

    if (shouldCheck) {
      await this.page.check(selector);
    } else {
      await this.page.uncheck(selector);
    }
  }

  /**
   * Submit the form and wait for the response
   * Requirements: 3.5, 3.6, 3.7, 5.3
   */
  private async submitFormAndWaitForResponse(): Promise<string | undefined> {
    if (!this.page) {
      throw new Error('Browser not initialized');
    }

    try {
      // Find and click the submit button
      // Try multiple common submit button selectors
      const submitSelectors = [
        'button[type="submit"]',
        'input[type="submit"]',
        'button:has-text("Submit")',
        'button:has-text("Send")',
        '[data-testid="submit-button"]',
        '.submit-button',
      ];

      let submitButton = null;
      let usedSelector = '';

      for (const selector of submitSelectors) {
        submitButton = await this.page.$(selector);
        if (submitButton) {
          usedSelector = selector;
          break;
        }
      }

      if (!submitButton) {
        throw new Error('Submit button not found on the form');
      }

      console.log('\nSubmitting form...');

      // Wait for navigation or response after clicking submit
      // Use Promise.race to implement 30-second timeout
      const submissionTimeout = this.config.timeouts.submission;

      const submissionPromise = Promise.race([
        // Wait for navigation or network response
        Promise.all([
          this.page.click(usedSelector),
          this.page.waitForLoadState('networkidle', { timeout: submissionTimeout }),
        ]),
        // Timeout promise
        new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error('Form submission timed out after 30 seconds')),
            submissionTimeout
          )
        ),
      ]);

      await submissionPromise;

      console.log('Form submitted successfully!');

      // Extract confirmation identifier from the response page
      const confirmationId = await this.extractConfirmationId();

      return confirmationId;
    } catch (error) {
      // Requirement 5.3: Log timeout error and mark submission as failed
      if (error instanceof Error && error.message.includes('timed out')) {
        const timeoutError = 'Form submission timed out after 30 seconds';
        console.error(timeoutError);
        throw new Error(timeoutError);
      }
      throw error;
    }
  }

  /**
   * Extract confirmation identifier from the submission response page
   * Requirements: 3.7
   */
  private async extractConfirmationId(): Promise<string | undefined> {
    if (!this.page) {
      return undefined;
    }

    try {
      // Try to find confirmation ID using various common patterns
      const confirmationSelectors = [
        '[data-confirmation-id]',
        '[data-testid="confirmation-id"]',
        '.confirmation-id',
        '#confirmation-id',
        'text=/confirmation.*id/i',
        'text=/reference.*number/i',
      ];

      for (const selector of confirmationSelectors) {
        try {
          const element = await this.page.$(selector);
          if (element) {
            const text = await element.textContent();
            if (text) {
              // Extract ID from text (remove labels like "Confirmation ID: ")
              const match = text.match(/[A-Z0-9-]+/);
              return match ? match[0] : text.trim();
            }
          }
        } catch (error) {
          // Continue to next selector
          continue;
        }
      }

      // If no specific confirmation element found, check URL for confirmation parameter
      const url = this.page.url();
      const urlParams = new URL(url).searchParams;
      const confirmationFromUrl =
        urlParams.get('confirmation') ||
        urlParams.get('confirmationId') ||
        urlParams.get('id') ||
        urlParams.get('reference');

      if (confirmationFromUrl) {
        return confirmationFromUrl;
      }

      // Return undefined if no confirmation ID found (submission may still be successful)
      return undefined;
    } catch (error) {
      // If extraction fails, return undefined (submission may still be successful)
      return undefined;
    }
  }

  /**
   * Capture a screenshot on error for debugging
   * Requirements: 5.3
   */
  private async captureErrorScreenshot(error: unknown): Promise<void> {
    if (!this.page) {
      return;
    }

    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const errorMessage = error instanceof Error ? error.message : String(error);
      const sanitizedMessage = errorMessage
        .substring(0, 50)
        .replace(/[^a-zA-Z0-9]/g, '_');
      const screenshotPath = `${this.config.outputDirectory}/error-${timestamp}-${sanitizedMessage}.png`;

      await this.page.screenshot({
        path: screenshotPath,
        fullPage: true,
      });

      console.log(`Error screenshot saved to: ${screenshotPath}`);
    } catch (screenshotError) {
      // If screenshot capture fails, log but don't throw
      console.warn(
        `Failed to capture error screenshot: ${
          screenshotError instanceof Error ? screenshotError.message : String(screenshotError)
        }`
      );
    }
  }

  /**
   * Clean up browser resources
   * Requirements: 3.8
   * 
   * This method ensures browser resources are properly released even if errors occur.
   * It handles cleanup failures gracefully to avoid masking original errors.
   */
  async cleanup(): Promise<void> {
    const errors: string[] = [];

    // Close page
    if (this.page) {
      try {
        await this.page.close();
        this.page = null;
      } catch (error) {
        const errorMsg = `Failed to close page: ${error instanceof Error ? error.message : String(error)}`;
        errors.push(errorMsg);
        console.warn(errorMsg);
      }
    }

    // Close browser context
    if (this.context) {
      try {
        await this.context.close();
        this.context = null;
      } catch (error) {
        const errorMsg = `Failed to close browser context: ${error instanceof Error ? error.message : String(error)}`;
        errors.push(errorMsg);
        console.warn(errorMsg);
      }
    }

    // Close browser
    if (this.browser) {
      try {
        await this.browser.close();
        this.browser = null;
      } catch (error) {
        const errorMsg = `Failed to close browser: ${error instanceof Error ? error.message : String(error)}`;
        errors.push(errorMsg);
        console.warn(errorMsg);
      }
    }

    // If there were any cleanup errors, log them but don't throw
    // This prevents masking the original error that caused cleanup to be called
    if (errors.length > 0) {
      console.warn(`Browser cleanup completed with ${errors.length} warning(s)`);
    }
  }
}
