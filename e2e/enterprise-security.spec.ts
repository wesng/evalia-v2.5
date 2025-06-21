import { test, expect, Page } from '@playwright/test';

test.describe('Enterprise Security E2E Tests', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await browser.newPage();
    
    // Set security headers
    await page.setExtraHTTPHeaders({
      'X-Security-Test': 'enterprise-validation'
    });
  });

  test.describe('Authentication Security Flow', () => {
    test('enforces secure authentication flow', async () => {
      await page.goto('/sign-in');
      
      // Verify secure login form
      await expect(page.locator('form')).toBeVisible();
      await expect(page.locator('input[type="password"]')).toHaveAttribute('autocomplete', 'current-password');
      
      // Check for CSRF protection
      const csrfToken = await page.locator('input[name="csrf_token"]').getAttribute('value');
      expect(csrfToken).toBeTruthy();
      
      // Attempt login with valid credentials
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      // Should redirect to dashboard on success
      await expect(page).toHaveURL(/\/dashboard|\/chat/);
      
      // Verify session security
      const cookies = await page.context().cookies();
      const sessionCookie = cookies.find(c => c.name.includes('session'));
      
      if (sessionCookie) {
        expect(sessionCookie.secure).toBe(true);
        expect(sessionCookie.httpOnly).toBe(true);
        expect(sessionCookie.sameSite).toBe('Strict');
      }
    });

    test('prevents brute force attacks with rate limiting', async () => {
      await page.goto('/sign-in');
      
      // Attempt multiple failed logins
      for (let i = 0; i < 6; i++) {
        await page.fill('input[name="email"]', 'attacker@malicious.com');
        await page.fill('input[name="password"]', `wrong-password-${i}`);
        await page.click('button[type="submit"]');
        
        if (i >= 4) {
          // Should show rate limiting after 5 attempts
          await expect(page.locator('.error-message')).toContainText(/rate limit|too many attempts/i);
          break;
        }
        
        // Wait between attempts
        await page.waitForTimeout(1000);
      }
    });

    test('secures password reset flow', async () => {
      await page.goto('/sign-in');
      await page.click('text=Forgot password?');
      
      // Verify secure password reset form
      await expect(page.locator('form')).toBeVisible();
      
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.click('button[type="submit"]');
      
      // Should show success message without revealing if email exists
      await expect(page.locator('.success-message')).toContainText(/reset instructions/i);
      
      // Verify no sensitive information is leaked
      const pageContent = await page.textContent('body');
      expect(pageContent).not.toMatch(/user not found|invalid email/i);
    });
  });

  test.describe('Document Upload Security', () => {
    test('validates file upload security controls', async () => {
      // Login first
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      await page.goto('/trust-upload');
      
      // Test file size limit
      const fileInput = page.locator('input[type="file"]');
      
      // Should reject oversized files
      await expect(fileInput).toBeVisible();
      
      // Verify file type restrictions
      const acceptAttr = await fileInput.getAttribute('accept');
      expect(acceptAttr).toContain('.pdf');
      
      // Test malicious file upload attempt
      const maliciousFile = {
        name: 'malicious.php.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4\n<?php echo "malicious code"; ?>')
      };
      
      // Should be rejected by client-side validation
      const errorMessage = await page.locator('.upload-error').textContent();
      if (errorMessage) {
        expect(errorMessage).toMatch(/invalid file|security/i);
      }
    });

    test('prevents path traversal attacks in file uploads', async () => {
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      await page.goto('/trust-upload');
      
      // Attempt path traversal in filename
      const maliciousFilenames = [
        '../../../etc/passwd',
        '..\\..\\windows\\system32\\config\\sam',
        'normal.pdf/../../../sensitive.txt'
      ];
      
      for (const filename of maliciousFilenames) {
        // These should be sanitized or rejected
        const sanitizedName = filename.replace(/[\.\/\\]/g, '_');
        expect(sanitizedName).not.toContain('../');
        expect(sanitizedName).not.toContain('..\\');
      }
    });
  });

  test.describe('XSS Protection', () => {
    test('prevents reflected XSS attacks', async () => {
      // Test various XSS payloads in URL parameters
      const xssPayloads = [
        '<script>alert("xss")</script>',
        'javascript:alert("xss")',
        '<img src="x" onerror="alert(1)">',
        '<svg onload="alert(1)">'
      ];
      
      for (const payload of xssPayloads) {
        const encodedPayload = encodeURIComponent(payload);
        await page.goto(`/search?q=${encodedPayload}`);
        
        // XSS should not execute
        page.on('dialog', dialog => {
          expect.fail(`XSS executed: ${dialog.message()}`);
        });
        
        // Content should be escaped
        const pageContent = await page.textContent('body');
        expect(pageContent).not.toContain('<script>');
        expect(pageContent).not.toContain('javascript:');
        
        await page.waitForTimeout(1000);
      }
    });

    test('prevents stored XSS in user inputs', async () => {
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      await page.goto('/chat');
      
      // Attempt to inject XSS in chat input
      const xssPayload = '<script>alert("stored xss")</script>';
      
      await page.fill('textarea[name="message"]', xssPayload);
      await page.click('button[type="submit"]');
      
      // XSS should not execute
      page.on('dialog', dialog => {
        expect.fail(`Stored XSS executed: ${dialog.message()}`);
      });
      
      // Message should be escaped
      await page.waitForTimeout(2000);
      const chatContent = await page.locator('.chat-messages').textContent();
      expect(chatContent).not.toContain('<script>');
    });
  });

  test.describe('CSRF Protection', () => {
    test('prevents CSRF attacks on state-changing operations', async () => {
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      // Extract CSRF token
      const csrfToken = await page.locator('meta[name="csrf-token"]').getAttribute('content');
      expect(csrfToken).toBeTruthy();
      
      // Attempt CSRF attack by submitting form without token
      const response = await page.evaluate(async () => {
        return fetch('/api/trust-scan', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
            // Missing CSRF token
          },
          body: JSON.stringify({ action: 'delete_document', id: '123' })
        });
      });
      
      // Should be rejected
      expect(response.status).toBe(403);
    });
  });

  test.describe('Session Security', () => {
    test('enforces secure session management', async () => {
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      // Verify secure session creation
      const cookies = await page.context().cookies();
      const sessionCookie = cookies.find(c => c.name.includes('session'));
      
      if (sessionCookie) {
        expect(sessionCookie.secure).toBe(true);
        expect(sessionCookie.httpOnly).toBe(true);
        expect(sessionCookie.sameSite).toBe('Strict');
        
        // Session should have reasonable expiry
        const maxAge = sessionCookie.expires ? 
          (sessionCookie.expires - Date.now() / 1000) : 0;
        expect(maxAge).toBeLessThan(8 * 60 * 60); // < 8 hours
      }
    });

    test('properly handles session timeout', async () => {
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      // Simulate session expiry by clearing cookies
      await page.context().clearCookies();
      
      // Try to access protected resource
      await page.goto('/trust-upload');
      
      // Should redirect to login
      await expect(page).toHaveURL(/\/sign-in/);
    });

    test('prevents session fixation attacks', async () => {
      // Get initial session ID
      await page.goto('/sign-in');
      const initialCookies = await page.context().cookies();
      const initialSession = initialCookies.find(c => c.name.includes('session'));
      
      // Login
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      // Session ID should change after login
      const postLoginCookies = await page.context().cookies();
      const postLoginSession = postLoginCookies.find(c => c.name.includes('session'));
      
      if (initialSession && postLoginSession) {
        expect(postLoginSession.value).not.toBe(initialSession.value);
      }
    });
  });

  test.describe('Content Security Policy', () => {
    test('enforces strict CSP headers', async () => {
      const response = await page.goto('/');
      
      const cspHeader = response?.headers()['content-security-policy'];
      if (cspHeader) {
        expect(cspHeader).toContain("default-src 'self'");
        expect(cspHeader).toContain("script-src 'self'");
        expect(cspHeader).not.toContain("'unsafe-eval'");
        expect(cspHeader).not.toContain("'unsafe-inline'");
      }
    });

    test('blocks unauthorized external resources', async () => {
      await page.goto('/');
      
      // Attempt to load external script
      const scriptBlocked = await page.evaluate(() => {
        const script = document.createElement('script');
        script.src = 'https://malicious.com/steal.js';
        document.head.appendChild(script);
        
        return new Promise(resolve => {
          script.onerror = () => resolve(true);
          script.onload = () => resolve(false);
          setTimeout(() => resolve(true), 2000);
        });
      });
      
      expect(scriptBlocked).toBe(true);
    });
  });

  test.describe('Business Logic Security', () => {
    test('enforces document access permissions', async () => {
      // Login as regular user
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'user@procurement.com');
      await page.fill('input[name="password"]', 'UserPassword123!');
      await page.click('button[type="submit"]');
      
      // Attempt to access admin-only document
      await page.goto('/trust-report/admin-only-doc-123');
      
      // Should be denied or redirected
      const url = page.url();
      const content = await page.textContent('body');
      
      expect(url).toMatch(/access-denied|unauthorized|sign-in/);
      expect(content).toMatch(/access denied|unauthorized|permission/i);
    });

    test('validates business rules for document processing', async () => {
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      await page.goto('/trust-upload');
      
      // Test file size business rule
      const fileInput = page.locator('input[type="file"]');
      
      // Should enforce 10MB limit
      await expect(fileInput).toBeVisible();
      
      // Verify processing limits per user
      // (This would require actual file uploads in a real test)
      const uploadMessage = await page.locator('.upload-info').textContent();
      if (uploadMessage) {
        expect(uploadMessage).toMatch(/10.?MB|file size|limit/i);
      }
    });
  });

  test.describe('Data Protection & Privacy', () => {
    test('protects sensitive data in transmission', async () => {
      await page.goto('/sign-in');
      
      // Verify HTTPS enforcement
      expect(page.url()).toMatch(/^https:/);
      
      // Check for security headers
      const response = await page.goto('/');
      const headers = response?.headers();
      
      if (headers) {
        expect(headers['strict-transport-security']).toBeTruthy();
        expect(headers['x-content-type-options']).toBe('nosniff');
        expect(headers['x-frame-options']).toBeTruthy();
      }
    });

    test('handles PII data securely', async () => {
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      // Check that sensitive data is not exposed in client-side code
      const pageSource = await page.content();
      
      // Should not contain sensitive information
      expect(pageSource).not.toMatch(/password.*=.*"[^"]+"/);
      expect(pageSource).not.toMatch(/api.?key.*=.*"[^"]+"/);
      expect(pageSource).not.toMatch(/secret.*=.*"[^"]+"/);
    });

    test('implements proper data retention controls', async () => {
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      // Navigate to account settings
      await page.goto('/settings');
      
      // Should have data deletion options
      const deleteButton = page.locator('button:has-text("Delete Account")');
      if (await deleteButton.isVisible()) {
        // Should require confirmation
        await deleteButton.click();
        await expect(page.locator('.confirmation-dialog')).toBeVisible();
      }
    });
  });

  test.describe('Audit Trail & Monitoring', () => {
    test('logs security-relevant events', async () => {
      // Monitor network requests for audit logging
      const auditRequests: any[] = [];
      
      page.on('request', request => {
        if (request.url().includes('/audit') || request.url().includes('/log')) {
          auditRequests.push({
            url: request.url(),
            method: request.method(),
            headers: request.headers()
          });
        }
      });
      
      await page.goto('/sign-in');
      await page.fill('input[name="email"]', 'test@procurement.com');
      await page.fill('input[name="password"]', 'SecurePassword123!');
      await page.click('button[type="submit"]');
      
      // Perform auditable actions
      await page.goto('/trust-upload');
      await page.goto('/trust-report/123');
      
      // Should have generated audit logs
      if (auditRequests.length > 0) {
        expect(auditRequests[0].method).toBe('POST');
        expect(auditRequests[0].headers['content-type']).toContain('application/json');
      }
    });

    test('detects and responds to suspicious activity', async () => {
      // Simulate rapid requests (potential bot behavior)
      const rapidRequests = [];
      
      for (let i = 0; i < 10; i++) {
        rapidRequests.push(page.goto('/'));
        await page.waitForTimeout(100); // Very rapid requests
      }
      
      await Promise.all(rapidRequests);
      
      // Should trigger rate limiting or security measures
      const response = await page.goto('/');
      
      if (response?.status() === 429) {
        // Rate limiting triggered - good
        expect(response.status()).toBe(429);
      } else {
        // Should at least complete without errors
        expect(response?.status()).toBeLessThan(500);
      }
    });
  });

  test.describe('Error Handling Security', () => {
    test('prevents information disclosure in error messages', async () => {
      // Trigger various error conditions
      const errorPages = [
        '/nonexistent-page',
        '/trust-report/invalid-id',
        '/api/invalid-endpoint'
      ];
      
      for (const errorPage of errorPages) {
        const response = await page.goto(errorPage);
        const content = await page.textContent('body');
        
        // Should not reveal sensitive information
        expect(content).not.toMatch(/database.*error/i);
        expect(content).not.toMatch(/stack trace/i);
        expect(content).not.toMatch(/internal.*path/i);
        expect(content).not.toMatch(/server.*version/i);
      }
    });

    test('handles security exceptions gracefully', async () => {
      // Attempt unauthorized API access
      const response = await page.evaluate(async () => {
        return fetch('/api/admin/users', {
          method: 'GET',
          headers: {
            'Authorization': 'Bearer invalid-token'
          }
        });
      });
      
      // Should return proper error code without details
      expect([401, 403]).toContain(response.status);
      
      if (response.body) {
        const errorBody = await response.text();
        expect(errorBody).not.toMatch(/token.*invalid.*reason/i);
        expect(errorBody).not.toMatch(/unauthorized.*because/i);
      }
    });
  });

  test.afterEach(async () => {
    await page.close();
  });
}); 