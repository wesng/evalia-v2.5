import { test, expect } from '@playwright/test';

const STORYBOOK_URL = 'http://localhost:6006';

test.describe('Chat Interface Visual Regression', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to Storybook chat interface story
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--empty`);
    
    // Wait for story to load
    await page.waitForSelector('[data-testid="chat-interface"]');
  });

  test('empty state matches baseline', async ({ page }) => {
    // Test empty document chat mode
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--empty`);
    
    const chatInterface = page.locator('[data-testid="chat-interface"]');
    await expect(chatInterface).toBeVisible();
    
    // Take screenshot for visual comparison
    await expect(chatInterface).toHaveScreenshot('chat-interface-empty.png');
  });

  test('loading state matches baseline', async ({ page }) => {
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--loading`);
    
    const chatInterface = page.locator('[data-testid="chat-interface"]');
    await expect(chatInterface).toBeVisible();
    
    // Wait for loading spinner animation to stabilize
    await page.waitForTimeout(500);
    
    await expect(chatInterface).toHaveScreenshot('chat-interface-loading.png');
  });

  test('streaming state matches baseline', async ({ page }) => {
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--streaming`);
    
    const chatInterface = page.locator('[data-testid="chat-interface"]');
    await expect(chatInterface).toBeVisible();
    
    // Wait for animations to settle
    await page.waitForTimeout(500);
    
    await expect(chatInterface).toHaveScreenshot('chat-interface-streaming.png');
  });

  test('error state matches baseline', async ({ page }) => {
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--error`);
    
    const chatInterface = page.locator('[data-testid="chat-interface"]');
    await expect(chatInterface).toBeVisible();
    
    await expect(chatInterface).toHaveScreenshot('chat-interface-error.png');
  });

  test('happy path state matches baseline', async ({ page }) => {
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--happy-path`);
    
    const chatInterface = page.locator('[data-testid="chat-interface"]');
    await expect(chatInterface).toBeVisible();
    
    await expect(chatInterface).toHaveScreenshot('chat-interface-happy-path.png');
  });

  test('trust analysis mode matches baseline', async ({ page }) => {
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--trust-analysis-mode`);
    
    const chatInterface = page.locator('[data-testid="chat-interface"]');
    await expect(chatInterface).toBeVisible();
    
    await expect(chatInterface).toHaveScreenshot('chat-interface-trust-analysis.png');
  });

  test('responsive design - mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--happy-path`);
    
    const chatInterface = page.locator('[data-testid="chat-interface"]');
    await expect(chatInterface).toBeVisible();
    
    await expect(chatInterface).toHaveScreenshot('chat-interface-mobile.png');
  });

  test('responsive design - tablet viewport', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--happy-path`);
    
    const chatInterface = page.locator('[data-testid="chat-interface"]');
    await expect(chatInterface).toBeVisible();
    
    await expect(chatInterface).toHaveScreenshot('chat-interface-tablet.png');
  });
});

test.describe('Chat Interface Component Behavior', () => {
  test('UI elements have correct accessibility attributes', async ({ page }) => {
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--empty`);
    
    // Check for proper ARIA labels and roles
    const messageInput = page.locator('[data-testid="message-input"]');
    const sendButton = page.locator('[data-testid="send-button"]');
    const chatHeader = page.locator('[data-testid="chat-header"]');
    
    await expect(messageInput).toBeVisible();
    await expect(sendButton).toBeVisible();
    await expect(chatHeader).toBeVisible();
    
    // Verify disabled state is properly indicated
    await expect(messageInput).toBeDisabled();
    await expect(sendButton).toBeDisabled();
  });

  test('keyboard navigation works correctly', async ({ page }) => {
    await page.goto(`${STORYBOOK_URL}/iframe.html?id=chat-interface--happy-path`);
    
    // Tab through interactive elements
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-testid="message-input"]')).toBeFocused();
    
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-testid="send-button"]')).toBeFocused();
  });
}); 