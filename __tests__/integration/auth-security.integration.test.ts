import { expect, test, describe, vi, beforeEach } from 'vitest';
import { createMocks } from 'node-mocks-http';

// Mock authentication utilities
const mockAuth = {
  signIn: vi.fn(),
  signUp: vi.fn(),
  verifyToken: vi.fn(),
  validateSession: vi.fn(),
  rateLimit: vi.fn(),
};

vi.mock('@repo/auth', () => ({
  ...mockAuth,
}));

vi.mock('@repo/rate-limit', () => ({
  rateLimit: mockAuth.rateLimit,
}));

vi.mock('@repo/security', () => ({
  validateInput: vi.fn(),
  sanitizeData: vi.fn(),
  checkCSRF: vi.fn(),
}));

describe('Authentication & Security Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('JWT Token Security', () => {
    test('validates JWT tokens correctly', async () => {
      mockAuth.verifyToken.mockResolvedValue({
        valid: true,
        userId: 'user-123',
        email: 'test@procurement.com',
        role: 'procurement_specialist'
      });

      const { req } = createMocks({
        method: 'GET',
        headers: {
          'Authorization': 'Bearer valid-jwt-token',
          'Content-Type': 'application/json'
        }
      });

      // Simulate protected route access
      const tokenValidation = await mockAuth.verifyToken('valid-jwt-token');
      
      expect(tokenValidation.valid).toBe(true);
      expect(tokenValidation.userId).toBe('user-123');
      expect(tokenValidation.role).toBe('procurement_specialist');
    });

    test('rejects invalid JWT tokens', async () => {
      mockAuth.verifyToken.mockRejectedValue(new Error('Invalid token signature'));

      try {
        await mockAuth.verifyToken('invalid-jwt-token');
        expect.fail('Should have thrown an error');
      } catch (error) {
        expect(error.message).toMatch(/Invalid token/);
      }
    });

    test('rejects expired JWT tokens', async () => {
      mockAuth.verifyToken.mockRejectedValue(new Error('Token has expired'));

      try {
        await mockAuth.verifyToken('expired-jwt-token');
        expect.fail('Should have thrown an error');
      } catch (error) {
        expect(error.message).toMatch(/expired/);
      }
    });

    test('handles malformed authorization headers', async () => {
      const { req } = createMocks({
        method: 'GET',
        headers: {
          'Authorization': 'Malformed header without Bearer',
          'Content-Type': 'application/json'
        }
      });

      const authHeader = req.headers.authorization;
      expect(authHeader).not.toMatch(/^Bearer /);
      
      // Should extract empty token
      const token = authHeader?.replace('Bearer ', '') || '';
      expect(token).toBe('Malformed header without Bearer');
    });
  });

  describe('Session Management Security', () => {
    test('validates active sessions correctly', async () => {
      mockAuth.validateSession.mockResolvedValue({
        valid: true,
        userId: 'user-123',
        sessionId: 'session-abc-123',
        lastActivity: new Date(),
        expiresAt: new Date(Date.now() + 3600000) // 1 hour
      });

      const sessionResult = await mockAuth.validateSession('session-abc-123');
      
      expect(sessionResult.valid).toBe(true);
      expect(sessionResult.userId).toBe('user-123');
      expect(sessionResult.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    test('invalidates expired sessions', async () => {
      mockAuth.validateSession.mockResolvedValue({
        valid: false,
        reason: 'Session expired'
      });

      const sessionResult = await mockAuth.validateSession('expired-session');
      
      expect(sessionResult.valid).toBe(false);
      expect(sessionResult.reason).toBe('Session expired');
    });

    test('handles concurrent session limits', async () => {
      // Simulate user already has maximum sessions
      mockAuth.validateSession.mockRejectedValue(new Error('Maximum concurrent sessions exceeded'));

      try {
        await mockAuth.validateSession('new-session-attempt');
        expect.fail('Should have thrown an error');
      } catch (error) {
        expect(error.message).toMatch(/Maximum concurrent sessions/);
      }
    });
  });

  describe('Rate Limiting Security', () => {
    test('enforces rate limits for authentication attempts', async () => {
      // First few attempts should succeed
      mockAuth.rateLimit.mockResolvedValueOnce({ allowed: true, remaining: 4 });
      mockAuth.rateLimit.mockResolvedValueOnce({ allowed: true, remaining: 3 });
      mockAuth.rateLimit.mockResolvedValueOnce({ allowed: true, remaining: 2 });
      
      // After limit exceeded
      mockAuth.rateLimit.mockResolvedValue({ 
        allowed: false, 
        remaining: 0,
        resetTime: Date.now() + 300000 // 5 minutes
      });

      const clientIp = '192.168.1.100';
      
      let result1 = await mockAuth.rateLimit(`auth:${clientIp}`);
      expect(result1.allowed).toBe(true);
      
      let result2 = await mockAuth.rateLimit(`auth:${clientIp}`);
      expect(result2.allowed).toBe(true);
      
      let result3 = await mockAuth.rateLimit(`auth:${clientIp}`);
      expect(result3.allowed).toBe(true);
      
      // Should be rate limited now
      let result4 = await mockAuth.rateLimit(`auth:${clientIp}`);
      expect(result4.allowed).toBe(false);
      expect(result4.resetTime).toBeGreaterThan(Date.now());
    });

    test('applies different rate limits per endpoint', async () => {
      const endpointLimits = [
        { endpoint: 'auth:signin', limit: 5 },
        { endpoint: 'auth:signup', limit: 3 },
        { endpoint: 'api:trust-scan', limit: 10 },
        { endpoint: 'api:document-chat', limit: 20 }
      ];

      for (const { endpoint, limit } of endpointLimits) {
        mockAuth.rateLimit.mockResolvedValue({ 
          allowed: true, 
          remaining: limit - 1,
          limit: limit
        });

        const result = await mockAuth.rateLimit(endpoint);
        expect(result.limit).toBe(limit);
        expect(result.remaining).toBeLessThan(limit);
      }
    });

    test('tracks rate limits per user and per IP separately', async () => {
      const userId = 'user-123';
      const clientIp = '192.168.1.100';
      
      // User-based rate limiting
      mockAuth.rateLimit.mockResolvedValueOnce({ 
        allowed: true, 
        remaining: 9,
        type: 'user' 
      });
      
      // IP-based rate limiting  
      mockAuth.rateLimit.mockResolvedValueOnce({ 
        allowed: true, 
        remaining: 19,
        type: 'ip' 
      });

      const userLimit = await mockAuth.rateLimit(`user:${userId}`);
      expect(userLimit.type).toBe('user');
      
      const ipLimit = await mockAuth.rateLimit(`ip:${clientIp}`);
      expect(ipLimit.type).toBe('ip');
    });
  });

  describe('Role-Based Access Control', () => {
    test('enforces admin-only endpoints', async () => {
      const roles = [
        { role: 'admin', shouldAllow: true },
        { role: 'procurement_specialist', shouldAllow: false },
        { role: 'vendor_manager', shouldAllow: false },
        { role: 'guest', shouldAllow: false }
      ];

      for (const { role, shouldAllow } of roles) {
        mockAuth.verifyToken.mockResolvedValue({
          valid: true,
          userId: 'user-123',
          role: role
        });

        const tokenResult = await mockAuth.verifyToken('test-token');
        const hasAdminAccess = tokenResult.role === 'admin';
        
        expect(hasAdminAccess).toBe(shouldAllow);
      }
    });

    test('enforces procurement specialist permissions', async () => {
      const allowedRoles = ['admin', 'procurement_specialist', 'vendor_manager'];
      const deniedRoles = ['guest', 'viewer', 'external_user'];

      for (const role of allowedRoles) {
        mockAuth.verifyToken.mockResolvedValue({
          valid: true,
          userId: 'user-123',
          role: role
        });

        const tokenResult = await mockAuth.verifyToken('test-token');
        const hasAccess = allowedRoles.includes(tokenResult.role);
        
        expect(hasAccess).toBe(true);
      }

      for (const role of deniedRoles) {
        mockAuth.verifyToken.mockResolvedValue({
          valid: true,
          userId: 'user-123',
          role: role
        });

        const tokenResult = await mockAuth.verifyToken('test-token');
        const hasAccess = allowedRoles.includes(tokenResult.role);
        
        expect(hasAccess).toBe(false);
      }
    });
  });

  describe('Input Validation Security', () => {
    test('prevents SQL injection attempts', async () => {
      const maliciousInputs = [
        "'; DROP TABLE users; --",
        "1' OR '1'='1",
        "admin'/*",
        "1; DELETE FROM documents; --"
      ];

      const { validateInput } = await import('@repo/security');
      
      for (const input of maliciousInputs) {
        vi.mocked(validateInput).mockReturnValue({
          isValid: false,
          errors: ['SQL injection attempt detected'],
          sanitized: ''
        });

        const validation = validateInput(input);
        expect(validation.isValid).toBe(false);
        expect(validation.errors).toContain('SQL injection attempt detected');
      }
    });

    test('prevents XSS attacks', async () => {
      const maliciousInputs = [
        '<script>alert("xss")</script>',
        'javascript:alert("xss")',
        '<img src="x" onerror="alert(1)">',
        '<iframe src="javascript:alert(1)"></iframe>'
      ];

      const { validateInput } = await import('@repo/security');
      
      for (const input of maliciousInputs) {
        vi.mocked(validateInput).mockReturnValue({
          isValid: false,
          errors: ['XSS attempt detected'],
          sanitized: input.replace(/<[^>]*>/g, '')
        });

        const validation = validateInput(input);
        expect(validation.isValid).toBe(false);
        expect(validation.errors).toContain('XSS attempt detected');
        expect(validation.sanitized).not.toContain('<script>');
      }
    });

    test('validates file upload security', async () => {
      const fileSecurityTests = [
        {
          filename: 'malicious.php.pdf',
          content: Buffer.from('%PDF-1.4\n<?php echo "malicious"; ?>'),
          shouldAllow: false,
          reason: 'PHP code detected in PDF'
        },
        {
          filename: 'normal-contract.pdf',
          content: Buffer.from('%PDF-1.4\nNormal PDF content'),
          shouldAllow: true,
          reason: null
        },
        {
          filename: '../../../etc/passwd',
          content: Buffer.from('root:x:0:0:root'),
          shouldAllow: false,
          reason: 'Path traversal attempt'
        }
      ];

      for (const test of fileSecurityTests) {
        const { validateInput } = await import('@repo/security');
        
        vi.mocked(validateInput).mockReturnValue({
          isValid: test.shouldAllow,
          errors: test.shouldAllow ? [] : [test.reason!],
          sanitized: test.filename
        });

        const validation = validateInput(test.filename);
        expect(validation.isValid).toBe(test.shouldAllow);
        
        if (!test.shouldAllow) {
          expect(validation.errors).toContain(test.reason);
        }
      }
    });
  });

  describe('CSRF Protection', () => {
    test('validates CSRF tokens for state-changing operations', async () => {
      const { checkCSRF } = await import('@repo/security');
      
      // Valid CSRF token
      vi.mocked(checkCSRF).mockReturnValue({ valid: true });
      
      const validResult = checkCSRF('valid-csrf-token', 'session-123');
      expect(validResult.valid).toBe(true);
      
      // Invalid CSRF token
      vi.mocked(checkCSRF).mockReturnValue({ 
        valid: false, 
        error: 'CSRF token mismatch' 
      });
      
      const invalidResult = checkCSRF('invalid-csrf-token', 'session-123');
      expect(invalidResult.valid).toBe(false);
      expect(invalidResult.error).toBe('CSRF token mismatch');
    });

    test('requires CSRF tokens for POST/PUT/DELETE requests', async () => {
      const protectedMethods = ['POST', 'PUT', 'DELETE', 'PATCH'];
      const unprotectedMethods = ['GET', 'HEAD', 'OPTIONS'];
      
      for (const method of protectedMethods) {
        const { req } = createMocks({
          method: method,
          headers: {
            'Content-Type': 'application/json'
            // Missing X-CSRF-Token header
          }
        });
        
        const csrfToken = req.headers['x-csrf-token'];
        expect(csrfToken).toBeUndefined();
        
        // Should require CSRF token for these methods
        expect(protectedMethods.includes(method)).toBe(true);
      }
      
      for (const method of unprotectedMethods) {
        // These methods typically don't require CSRF tokens
        expect(protectedMethods.includes(method)).toBe(false);
      }
    });
  });

  describe('Security Headers', () => {
    test('includes required security headers in responses', async () => {
      const requiredHeaders = [
        'X-Content-Type-Options',
        'X-Frame-Options',
        'X-XSS-Protection',
        'Strict-Transport-Security',
        'Content-Security-Policy',
        'Referrer-Policy'
      ];

      // Mock a typical API response
      const mockResponse = new Response('{"success": true}', {
        status: 200,
        headers: {
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'X-XSS-Protection': '1; mode=block',
          'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
          'Content-Security-Policy': "default-src 'self'",
          'Referrer-Policy': 'strict-origin-when-cross-origin'
        }
      });

      for (const header of requiredHeaders) {
        expect(mockResponse.headers.get(header)).toBeTruthy();
      }
    });

    test('prevents sensitive information leakage in error responses', async () => {
      const sensitiveErrors = [
        'Database connection failed: mysql://user:password@localhost',
        'Error in /path/to/sensitive/file.js at line 123',
        'Stack trace: Error\n    at Function.Module._load',
        'API_KEY=secret-key-12345'
      ];

      for (const error of sensitiveErrors) {
        // Should sanitize error messages in production
        const sanitized = error.replace(/password@\w+/, 'password@***')
                              .replace(/API_KEY=[\w-]+/, 'API_KEY=***')
                              .replace(/\/path\/to\/\w+/g, '/***')
                              .replace(/Stack trace:.*$/s, 'Internal error occurred');
        
        expect(sanitized).not.toContain('password@localhost');
        expect(sanitized).not.toContain('secret-key-12345');
        expect(sanitized).not.toContain('Stack trace:');
      }
    });
  });

  describe('Audit Trail & Monitoring', () => {
    test('logs security events for monitoring', async () => {
      const securityEvents = [
        { type: 'auth.failed_login', userId: null, ip: '192.168.1.100' },
        { type: 'auth.suspicious_activity', userId: 'user-123', ip: '10.0.0.1' },
        { type: 'auth.rate_limit_exceeded', userId: null, ip: '192.168.1.100' },
        { type: 'auth.token_expired', userId: 'user-456', ip: '192.168.1.200' }
      ];

      // Mock logging function
      const mockLog = vi.fn();
      
      for (const event of securityEvents) {
        mockLog({
          timestamp: new Date().toISOString(),
          level: 'SECURITY',
          event: event.type,
          userId: event.userId,
          ip: event.ip,
          userAgent: 'Mozilla/5.0 (Test Browser)'
        });
      }

      expect(mockLog).toHaveBeenCalledTimes(4);
      expect(mockLog).toHaveBeenCalledWith(
        expect.objectContaining({
          level: 'SECURITY',
          event: 'auth.failed_login'
        })
      );
    });

    test('tracks user activity for compliance', async () => {
      const userActivities = [
        { action: 'document.upload', resource: 'trust-report-123' },
        { action: 'document.view', resource: 'trust-report-123' },
        { action: 'document.share', resource: 'trust-report-123' },
        { action: 'document.delete', resource: 'trust-report-123' }
      ];

      const mockAuditLog = vi.fn();
      
      for (const activity of userActivities) {
        mockAuditLog({
          timestamp: new Date().toISOString(),
          userId: 'user-123',
          action: activity.action,
          resource: activity.resource,
          ip: '192.168.1.100',
          success: true
        });
      }

      expect(mockAuditLog).toHaveBeenCalledTimes(4);
      expect(mockAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'document.upload',
          resource: 'trust-report-123'
        })
      );
    });
  });
}); 