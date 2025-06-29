import { expect, test } from '@playwright/test';

test.describe('Comprehensive User Flows - Procurement Scenarios', () => {
  test.beforeEach(async ({ page }) => {
    // Set up test data and ensure clean state
    await page.goto('/');
  });

  test.describe('Multi-Document Analysis Workflow', () => {
    test('@critical: Procurement specialist analyzes multiple vendor contracts', async ({
      page,
    }) => {
      // Navigate to trust upload
      await page.goto('/trust-upload');

      // Upload first contract
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );
      await expect(page.locator('[data-testid=processing-status]')).toHaveText(
        'Processing...'
      );

      // Wait for first analysis to complete
      await expect(page.locator('[data-testid=trust-score]')).toBeVisible({
        timeout: 30000,
      });
      const firstScore = await page
        .locator('[data-testid=trust-score-value]')
        .textContent();

      // Save first report
      await page.click('[data-testid=save-report]');
      await expect(page.locator('[data-testid=save-success]')).toBeVisible();

      // Upload second contract for comparison
      await page.click('[data-testid=analyze-another]');
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );

      // Verify both documents are in comparison view
      await expect(page.locator('[data-testid=comparison-view]')).toBeVisible();
      await expect(
        page.locator('[data-testid=document-1-score]')
      ).toContainText(firstScore);
      await expect(
        page.locator('[data-testid=document-2-score]')
      ).toBeVisible();
    });

    test('handles document comparison with different risk levels', async ({
      page,
    }) => {
      await page.goto('/trust-upload');

      // Mock different risk scenarios
      await page.route('**/api/trust-scan', async (route) => {
        const requestCount = await page.evaluate(
          () => (window._requestCount = (window._requestCount || 0) + 1)
        );

        if (requestCount === 1) {
          // First document: High risk
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              trustScore: 45,
              overallRisk: 'High',
              flaggedClauses: [
                {
                  clause: 'Liability Cap',
                  risk: 'High',
                  explanation: 'Severely limited liability',
                },
              ],
            }),
          });
        } else {
          // Second document: Low risk
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              trustScore: 89,
              overallRisk: 'Low',
              flaggedClauses: [],
            }),
          });
        }
      });

      // Upload and analyze both documents
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );
      await expect(page.locator('[data-testid=trust-score-value]')).toHaveText(
        '45'
      );

      await page.click('[data-testid=analyze-another]');
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );
      await expect(page.locator('[data-testid=trust-score-value]')).toHaveText(
        '89'
      );

      // Verify comparison highlights differences
      await expect(page.locator('[data-testid=risk-comparison]')).toBeVisible();
      await expect(page.locator('[data-testid=recommendation]')).toContainText(
        'Document 2 shows significantly lower risk'
      );
    });
  });

  test.describe('Document Chat Integration', () => {
    test('seamlessly transitions from trust analysis to document chat', async ({
      page,
    }) => {
      await page.goto('/trust-upload');

      // Complete trust analysis
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );
      await expect(page.locator('[data-testid=trust-score]')).toBeVisible({
        timeout: 30000,
      });

      // Switch to document chat mode
      await page.click('[data-testid=switch-to-chat]');
      await expect(page.locator('[data-testid=chat-interface]')).toBeVisible();

      // Verify document context is preserved
      await expect(
        page.locator('[data-testid=document-context]')
      ).toContainText('sample-contract.pdf');

      // Ask questions about the document
      await page.fill(
        '[data-testid=message-input]',
        'What are the key payment terms?'
      );
      await page.click('[data-testid=send-button]');

      // Verify AI response references the specific document
      await expect(page.locator('[data-testid=ai-response]')).toBeVisible({
        timeout: 10000,
      });
      const response = await page
        .locator('[data-testid=ai-response]')
        .textContent();
      expect(response).toMatch(/(payment|contract|terms)/i);
    });

    test('handles follow-up questions with context retention', async ({
      page,
    }) => {
      await page.goto('/trust-upload?mode=chat');

      // Upload document for chat
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );
      await expect(page.locator('[data-testid=document-ready]')).toBeVisible();

      // First question
      await page.fill(
        '[data-testid=message-input]',
        'What are the main compliance requirements?'
      );
      await page.click('[data-testid=send-button]');
      await expect(
        page.locator('[data-testid=message-user]').first()
      ).toBeVisible();

      // Follow-up question
      await page.fill(
        '[data-testid=message-input]',
        'Are there any GDPR-specific clauses?'
      );
      await page.click('[data-testid=send-button]');

      // Verify conversation flow
      const messages = page.locator('[data-testid*=message-]');
      await expect(messages).toHaveCount(4); // 2 user + 2 assistant

      // Verify context is maintained in follow-up
      const lastResponse = page
        .locator('[data-testid=message-assistant]')
        .last();
      await expect(lastResponse).toBeVisible();
    });
  });

  test.describe('Error Recovery and Resilience', () => {
    test('gracefully handles network interruptions during analysis', async ({
      page,
    }) => {
      await page.goto('/trust-upload');

      // Simulate network failure during upload
      await page.route('**/api/trust-scan', async (route) => {
        await route.abort('failed');
      });

      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );

      // Verify error message appears
      await expect(page.locator('[data-testid=error-message]')).toBeVisible();
      await expect(page.locator('[data-testid=error-message]')).toContainText(
        /network.*try again/i
      );

      // Restore network and retry
      await page.unroute('**/api/trust-scan');
      await page.click('[data-testid=retry-button]');

      // Verify successful processing after retry
      await expect(page.locator('[data-testid=trust-score]')).toBeVisible({
        timeout: 30000,
      });
    });

    test('handles AI service timeouts gracefully', async ({ page }) => {
      await page.goto('/trust-upload?mode=chat');

      // Upload document successfully
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );
      await expect(page.locator('[data-testid=document-ready]')).toBeVisible();

      // Simulate AI service timeout
      await page.route('**/api/document-chat', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 5000)); // Long delay
        await route.fulfill({
          status: 504,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Gateway timeout' }),
        });
      });

      // Send message that will timeout
      await page.fill('[data-testid=message-input]', 'Analyze this contract');
      await page.click('[data-testid=send-button]');

      // Verify timeout handling
      await expect(page.locator('[data-testid=timeout-message]')).toBeVisible({
        timeout: 10000,
      });
      await expect(page.locator('[data-testid=timeout-message]')).toContainText(
        /taking longer.*try again/i
      );
    });

    test('recovers from invalid file uploads', async ({ page }) => {
      await page.goto('/trust-upload');

      // Try to upload invalid file type
      const invalidFile = await page.locator('input[type="file"]');
      await invalidFile.setInputFiles({
        name: 'test.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('This is not a PDF'),
      });

      // Verify error handling
      await expect(page.locator('[data-testid=file-error]')).toBeVisible();
      await expect(page.locator('[data-testid=file-error]')).toContainText(
        /only PDF files/i
      );

      // Upload valid file after error
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );
      await expect(page.locator('[data-testid=trust-score]')).toBeVisible({
        timeout: 30000,
      });
    });
  });

  test.describe('Performance and User Experience', () => {
    test('provides real-time progress feedback during analysis', async ({
      page,
    }) => {
      await page.goto('/trust-upload');

      // Mock progressive responses
      let stepCount = 0;
      await page.route('**/api/trust-scan', async (route) => {
        stepCount++;

        if (stepCount === 1) {
          await route.fulfill({
            status: 202,
            contentType: 'application/json',
            body: JSON.stringify({
              status: 'processing',
              step: 'Extracting text from PDF...',
            }),
          });
        } else if (stepCount === 2) {
          await route.fulfill({
            status: 202,
            contentType: 'application/json',
            body: JSON.stringify({
              status: 'processing',
              step: 'Analyzing contract clauses...',
            }),
          });
        } else {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              trustScore: 75,
              overallRisk: 'Medium',
              flaggedClauses: [],
            }),
          });
        }
      });

      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );

      // Verify progress messages appear
      await expect(
        page.locator('[data-testid=progress-message]')
      ).toContainText('Extracting text');
      await expect(
        page.locator('[data-testid=progress-message]')
      ).toContainText('Analyzing contract');
      await expect(page.locator('[data-testid=trust-score]')).toBeVisible();
    });

    test('handles large documents efficiently', async ({ page }) => {
      await page.goto('/trust-upload');

      // Create large file simulation
      const largeFileBuffer = Buffer.alloc(8 * 1024 * 1024); // 8MB
      await page.locator('input[type="file"]').setInputFiles({
        name: 'large-contract.pdf',
        mimeType: 'application/pdf',
        buffer: largeFileBuffer,
      });

      // Verify upload progress indicator
      await expect(page.locator('[data-testid=upload-progress]')).toBeVisible();

      // Verify processing doesn't timeout
      await expect(page.locator('[data-testid=trust-score]')).toBeVisible({
        timeout: 60000,
      });
    });
  });

  test.describe('Accessibility and Keyboard Navigation', () => {
    test('supports full keyboard navigation', async ({ page }) => {
      await page.goto('/trust-upload');

      // Navigate using tab key
      await page.keyboard.press('Tab'); // Focus file upload
      await expect(page.locator('[data-testid=file-upload]')).toBeFocused();

      await page.keyboard.press('Tab'); // Focus mode selector
      await expect(page.locator('[data-testid=mode-selector]')).toBeFocused();

      // Use arrow keys to change mode
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('[data-testid=mode-selector]')).toHaveValue(
        'chat'
      );

      // Upload file using Enter key
      await page.keyboard.press('Tab'); // Back to file upload
      await page.keyboard.press('Enter');

      // Verify keyboard accessibility is maintained
      await expect(page.locator('[data-testid=file-upload]')).toBeVisible();
    });

    test('provides screen reader friendly content', async ({ page }) => {
      await page.goto('/trust-upload');

      // Check ARIA labels
      await expect(page.locator('[data-testid=file-upload]')).toHaveAttribute(
        'aria-label'
      );

      // Upload file and check result accessibility
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );
      await expect(page.locator('[data-testid=trust-score]')).toBeVisible({
        timeout: 30000,
      });

      // Verify results have proper ARIA attributes
      await expect(page.locator('[data-testid=trust-score]')).toHaveAttribute(
        'aria-label'
      );
      await expect(page.locator('[data-testid=overall-risk]')).toHaveAttribute(
        'role',
        'status'
      );
    });
  });

  test.describe('Cross-Browser Compatibility', () => {
    test('maintains functionality across browser types', async ({
      page,
      browserName,
    }) => {
      await page.goto('/trust-upload');

      // Test core functionality regardless of browser
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );
      await expect(page.locator('[data-testid=trust-score]')).toBeVisible({
        timeout: 30000,
      });

      // Verify trust score displays correctly
      const trustScore = await page
        .locator('[data-testid=trust-score-value]')
        .textContent();
      expect(trustScore).toMatch(/^\d+$/);

      // Test chat mode works in all browsers
      await page.click('[data-testid=switch-to-chat]');
      await page.fill('[data-testid=message-input]', 'Test question');
      await page.click('[data-testid=send-button]');

      await expect(page.locator('[data-testid=message-user]')).toBeVisible();
    });
  });

  test.describe('Demo Preparation Scenarios', () => {
    test('@critical: Complete procurement demo flow without interruption', async ({
      page,
    }) => {
      // This test simulates the exact flow used in procurement demos
      await page.goto('/trust-upload');

      // Step 1: Upload vendor agreement
      await page.setInputFiles(
        '[data-testid=file-upload]',
        'test-fixtures/sample-contract.pdf'
      );
      await expect(page.locator('[data-testid=processing-status]')).toHaveText(
        'Processing...'
      );

      // Step 2: Review trust analysis results
      await expect(page.locator('[data-testid=trust-score]')).toBeVisible({
        timeout: 30000,
      });
      await expect(page.locator('[data-testid=overall-risk]')).toBeVisible();
      await expect(page.locator('[data-testid=flagged-clauses]')).toBeVisible();

      // Step 3: Ask specific compliance questions
      await page.click('[data-testid=switch-to-chat]');
      await page.fill(
        '[data-testid=message-input]',
        'Are there any GDPR compliance concerns?'
      );
      await page.click('[data-testid=send-button]');

      // Step 4: Verify comprehensive response
      await expect(page.locator('[data-testid=ai-response]')).toBeVisible({
        timeout: 10000,
      });

      // Step 5: Export results for procurement team
      await page.click('[data-testid=export-report]');
      await expect(page.locator('[data-testid=export-success]')).toBeVisible();

      // Verify entire flow completed without errors
      await expect(
        page.locator('[data-testid=error-message]')
      ).not.toBeVisible();
    });

    test('handles multiple demo scenarios back-to-back', async ({ page }) => {
      // Simulate running multiple demos in sequence
      const demoScenarios = [
        'Standard vendor agreement',
        'High-risk offshore contract',
        'GDPR-compliant EU vendor',
      ];

      for (const _scenario of demoScenarios) {
        await page.goto('/trust-upload');

        // Upload document for scenario
        await page.setInputFiles(
          '[data-testid=file-upload]',
          'test-fixtures/sample-contract.pdf'
        );
        await expect(page.locator('[data-testid=trust-score]')).toBeVisible({
          timeout: 30000,
        });

        // Verify clean state for each demo
        await expect(page.locator('[data-testid=document-name]')).toContainText(
          'sample-contract.pdf'
        );

        // Reset for next demo
        await page.click('[data-testid=clear-all]');
        await expect(page.locator('[data-testid=upload-area]')).toBeVisible();
      }
    });
  });
});
