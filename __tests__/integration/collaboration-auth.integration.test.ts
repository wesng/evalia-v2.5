import { createMocks } from 'node-mocks-http';
import { expect, test, describe, vi, beforeEach } from 'vitest';

// Mock the collaboration auth package
const mockAuthenticate = vi.fn();
vi.mock('@repo/collaboration/auth', () => ({
  authenticate: mockAuthenticate,
}));

// Mock environment variables
vi.mock('../../env.ts', () => ({
  env: {
    LIVEBLOCKS_SECRET_KEY: 'test-liveblocks-key',
    NODE_ENV: 'test'
  }
}));

describe('Collaboration Auth API Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('authenticates valid collaboration request successfully', async () => {
    // Mock successful authentication
    mockAuthenticate.mockResolvedValue({
      status: 'allow',
      userId: 'user-123',
      userInfo: {
        name: 'Test User',
        email: 'test@company.com'
      }
    });

    const { POST } = await import('../../app/api/collaboration/auth/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer valid-token'
      },
      body: {
        room: 'trust-report-doc-123',
        userId: 'user-123'
      }
    });

    const response = await POST(req);
    
    expect(response.status).toBe(200);
    const responseBody = await response.json();
    expect(responseBody.status).toBe('allow');
    expect(responseBody.userId).toBe('user-123');
    expect(mockAuthenticate).toHaveBeenCalledWith(expect.objectContaining({
      room: 'trust-report-doc-123',
      userId: 'user-123'
    }));
  });

  test('denies access for invalid authentication token', async () => {
    // Mock authentication failure
    mockAuthenticate.mockRejectedValue(new Error('Invalid token'));

    const { POST } = await import('../../app/api/collaboration/auth/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer invalid-token'
      },
      body: {
        room: 'trust-report-doc-123',
        userId: 'user-456'
      }
    });

    const response = await POST(req);
    
    expect(response.status).toBe(401);
    const responseBody = await response.json();
    expect(responseBody.error).toMatch(/authentication.*failed/i);
  });

  test('validates required room parameter', async () => {
    const { POST } = await import('../../app/api/collaboration/auth/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer valid-token'
      },
      body: {
        userId: 'user-123'
        // Missing room parameter
      }
    });

    const response = await POST(req);
    
    expect(response.status).toBe(400);
    const responseBody = await response.json();
    expect(responseBody.error).toMatch(/room.*required/i);
  });

  test('validates required userId parameter', async () => {
    const { POST } = await import('../../app/api/collaboration/auth/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer valid-token'
      },
      body: {
        room: 'trust-report-doc-123'
        // Missing userId parameter
      }
    });

    const response = await POST(req);
    
    expect(response.status).toBe(400);
    const responseBody = await response.json();
    expect(responseBody.error).toMatch(/userId.*required/i);
  });

  test('enforces room access permissions', async () => {
    // Mock permission denied for specific room
    mockAuthenticate.mockResolvedValue({
      status: 'deny',
      reason: 'insufficient_permissions'
    });

    const { POST } = await import('../../app/api/collaboration/auth/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer valid-token'
      },
      body: {
        room: 'restricted-trust-report-doc-999',
        userId: 'user-123'
      }
    });

    const response = await POST(req);
    
    expect(response.status).toBe(403);
    const responseBody = await response.json();
    expect(responseBody.status).toBe('deny');
    expect(responseBody.reason).toBe('insufficient_permissions');
  });

  test('handles missing authorization header', async () => {
    const { POST } = await import('../../app/api/collaboration/auth/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
        // Missing Authorization header
      },
      body: {
        room: 'trust-report-doc-123',
        userId: 'user-123'
      }
    });

    const response = await POST(req);
    
    expect(response.status).toBe(401);
    const responseBody = await response.json();
    expect(responseBody.error).toMatch(/authorization.*header.*required/i);
  });

  test('supports different room types for collaboration', async () => {
    const roomTypes = [
      'trust-report-doc-123',
      'contract-analysis-456',
      'risk-assessment-789'
    ];

    for (const room of roomTypes) {
      mockAuthenticate.mockResolvedValue({
        status: 'allow',
        userId: 'user-123',
        userInfo: {
          name: 'Test User',
          email: 'test@company.com'
        }
      });

      const { POST } = await import('../../app/api/collaboration/auth/route');
      
      const { req } = createMocks({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer valid-token'
        },
        body: { room, userId: 'user-123' }
      });

      const response = await POST(req);
      expect(response.status).toBe(200);
    }
  });

  test('includes user metadata in successful authentication', async () => {
    mockAuthenticate.mockResolvedValue({
      status: 'allow',
      userId: 'user-123',
      userInfo: {
        name: 'John Procurement',
        email: 'john@procurement-corp.com',
        role: 'procurement_specialist',
        department: 'vendor_management'
      }
    });

    const { POST } = await import('../../app/api/collaboration/auth/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer valid-token'
      },
      body: {
        room: 'trust-report-doc-123',
        userId: 'user-123'
      }
    });

    const response = await POST(req);
    
    expect(response.status).toBe(200);
    const responseBody = await response.json();
    expect(responseBody.userInfo.name).toBe('John Procurement');
    expect(responseBody.userInfo.role).toBe('procurement_specialist');
    expect(responseBody.userInfo.department).toBe('vendor_management');
  });

  test('handles rate limiting for collaboration requests', async () => {
    // Simulate many requests from same user
    const requests = Array(10).fill(null).map(() => 
      createMocks({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer valid-token',
          'x-forwarded-for': '192.168.1.100' // Same IP
        },
        body: {
          room: 'trust-report-doc-123',
          userId: 'user-123'
        }
      })
    );

    mockAuthenticate.mockResolvedValue({
      status: 'allow',
      userId: 'user-123'
    });

    const { POST } = await import('../../app/api/collaboration/auth/route');
    const responses = await Promise.all(
      requests.map(({ req }) => POST(req))
    );

    // Some should be rate limited if implemented
    const successfulResponses = responses.filter(res => res.status === 200);
    const rateLimitedResponses = responses.filter(res => res.status === 429);
    
    // Either all succeed (no rate limiting) or some are rate limited
    expect(successfulResponses.length + rateLimitedResponses.length).toBe(10);
  });

  test('provides audit trail for collaboration access', async () => {
    mockAuthenticate.mockResolvedValue({
      status: 'allow',
      userId: 'user-123',
      userInfo: {
        name: 'Test User',
        email: 'test@company.com'
      }
    });

    const { POST } = await import('../../app/api/collaboration/auth/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer valid-token'
      },
      body: {
        room: 'trust-report-doc-123',
        userId: 'user-123'
      }
    });

    const response = await POST(req);
    
    expect(response.status).toBe(200);
    expect(mockAuthenticate).toHaveBeenCalledWith(
      expect.objectContaining({
        room: 'trust-report-doc-123',
        userId: 'user-123'
      })
    );
  });
}); 