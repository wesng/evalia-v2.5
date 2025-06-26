import { expect, test } from '@playwright/test';

test.describe('Critical Business Flow - Trust Assessment @critical', () => {
  test.beforeEach(async ({ page }) => {
    // Mock successful authentication for demos
    await page.route('**/api/auth/**', (route) => {
      route.fulfill({
        status: 200,
        body: JSON.stringify({
          user: { id: 'demo-user', email: 'demo@procurement.com' },
        }),
      });
    });
  });

  test('Procurement specialist completes full trust assessment flow', async ({
    page,
  }) => {
    // This test covers the complete flow that generates revenue
    // Critical for procurement specialist demos

    // 1. Navigate to trust upload page
    await page.goto('/trust-upload');
    await expect(page.locator('h1')).toContainText(
      'Intelligent Document Analysis'
    );

    // 2. Verify key value propositions are visible (what procurement cares about)
    await expect(page.getByText('GDPR Compliant')).toBeVisible();
    await expect(page.getByText('Lightning Fast')).toBeVisible();
    await expect(page.getByText('Multi-Format Support')).toBeVisible();

    // 3. Click on Trust Score Analysis (primary procurement use case)
    await page.getByRole('button', { name: /Generate Trust Report/ }).click();

    // 4. Should navigate to chat with trust analysis mode
    await expect(page).toHaveURL(/\/chat\?mode=trust-analysis/);

    // 5. Verify the chat interface loads
    await expect(page.getByText(/AI Document Assistant/)).toBeVisible();

    // 6. Test file upload (mock the API response)
    await page.route('**/api/trust-scan', (route) => {
      route.fulfill({
        status: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportId: 'demo-report-123',
          documentUrl: 'https://demo-storage.com/contract.pdf',
          reportUrl: 'https://demo-storage.com/report.json',
          summary: {
            pages: 12,
            charactersAnalyzed: 15420,
            flaggedClauses: 3,
            overallRisk: 'Medium',
            trustScore: 78,
          },
        }),
      });
    });

    // 7. Upload a test document (simulate procurement uploading vendor contract)
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByText('Choose file').click();
    const fileChooser = await fileChooserPromise;

    // Create a mock PDF file for testing
    const buffer = Buffer.from('Mock PDF content for testing');
    await fileChooser.setFiles({
      name: 'vendor-contract.pdf',
      mimeType: 'application/pdf',
      buffer: buffer,
    });

    // 8. Verify processing feedback
    await expect(page.getByText(/Processing/)).toBeVisible({ timeout: 5000 });

    // 9. Wait for trust score results
    await expect(page.getByText(/Trust Score.*78/)).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText(/Medium.*risk/)).toBeVisible();
    await expect(page.getByText(/3.*flagged clauses/)).toBeVisible();

    // 10. Verify report navigation works
    await page.getByRole('button', { name: /View Full Report/ }).click();
    await expect(page).toHaveURL(/\/trust-report\/demo-report-123/);
  });

  test('AI Document Chat flow works for Q&A scenarios', async ({ page }) => {
    // Alternative flow that procurement might use for detailed questions

    await page.goto('/trust-upload');

    // Click on AI Document Assistant
    await page.getByRole('button', { name: /Start Analysis/ }).click();
    await expect(page).toHaveURL('/chat');

    // Mock document chat API
    await page.route('**/api/document-chat', (route) => {
      if (route.request().method() === 'POST') {
        route.fulfill({
          status: 200,
          headers: {
            'Content-Type': 'text/plain',
            'X-Document-Id': 'chat-doc-123',
            'X-Document-Pages': '8',
          },
          body: 'Based on the uploaded contract, I can see several key compliance requirements...',
        });
      }
    });

    // Test document upload + question
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByText('Upload Document').click();
    const fileChooser = await fileChooserPromise;

    await fileChooser.setFiles({
      name: 'compliance-doc.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('Mock compliance document'),
    });

    // Ask a typical procurement question
    await page.fill(
      '[placeholder*="Ask about your document"]',
      'What are the key compliance requirements in this contract?'
    );
    await page.getByRole('button', { name: /Send/ }).click();

    // Verify AI response appears
    await expect(page.getByText(/Based on the uploaded contract/)).toBeVisible({
      timeout: 10000,
    });
  });

  test('Error handling prevents demo disasters', async ({ page }) => {
    // Critical: Ensure graceful error handling during demos

    await page.goto('/chat?mode=trust-analysis');

    // Mock API failure
    await page.route('**/api/trust-scan', (route) => {
      route.fulfill({
        status: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error:
            'Failed to extract text from PDF. The document may be corrupted, password-protected, or contain only scanned images.',
        }),
      });
    });

    // Attempt to upload an invalid file
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByText('Choose file').click();
    const fileChooser = await fileChooserPromise;

    await fileChooser.setFiles({
      name: 'corrupted.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('Invalid PDF'),
    });

    // Verify user-friendly error message
    await expect(page.getByText(/Failed to extract text from PDF/)).toBeVisible(
      { timeout: 10000 }
    );
    await expect(page.getByText(/try a different document/)).toBeVisible();

    // Verify the interface remains functional
    await expect(page.getByText('Choose file')).toBeVisible();
  });
});
