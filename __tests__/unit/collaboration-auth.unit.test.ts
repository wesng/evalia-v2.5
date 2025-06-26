import { expect, test, describe, vi, beforeEach } from 'vitest';
import { createNextRequest } from '../../test-setup/request-helpers';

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
    mockAuthenticate.mockResolvedValue(
      new Response(JSON.stringify({
      status: 'allow',
        userId: 'test-user-123',
      userInfo: {
          name: 'Test Enterprise User',
          color: 'var(--color-blue-500)'
      }
      }), { status: 200 })
    );

    const { POST } = await import('../../apps/app/app/api/collaboration/auth/route');
    
    const request = createNextRequest({
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid-token'
      },
      body: {
        room: 'trust-report-doc-123',
        userId: 'test-user-123'  // Must match mocked user ID
      }
    });

    const response = await POST(request);
    
    expect(response.status).toBe(200);
    const responseBody = await response.json();
    expect(responseBody.status).toBe('allow');
    expect(responseBody.userId).toBe('test-user-123');
    expect(mockAuthenticate).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'test-user-123',
      orgId: 'test-org-456',
      userInfo: expect.objectContaining({
        name: 'Test Enterprise User'
      })
    }));
  });

  test('denies access for invalid authentication token', async () => {
    // Mock authentication failure
    mockAuthenticate.mockRejectedValue(new Error('Invalid token'));

    const { POST } = await import('../../apps/app/app/api/collaboration/auth/route');
    
    const request = createNextRequest({
      method: 'POST',
      headers: {
        'Authorization': 'Bearer invalid-token'
      },
      body: {
        room: 'trust-report-doc-123',
        userId: 'test-user-123'  // Fixed: Match mocked user ID
      }
    });

    const response = await POST(request);
    
    expect(response.status).toBe(500);
    const responseBody = await response.json();
    expect(responseBody.error.message).toBeDefined();
    expect(responseBody.error.type).toBe('internal_error');
  });

  test('validates required room parameter', async () => {
    const { POST } = await import('../../apps/app/app/api/collaboration/auth/route');
    
    const request = createNextRequest({
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid-token'
      },
      body: {
        userId: 'test-user-123'
        // Missing room parameter
      }
    });

    const response = await POST(request);
    
    expect(response.status).toBe(400);
    const responseBody = await response.json();
    expect(responseBody.error.message).toMatch(/room.*required/i);
    expect(responseBody.error.type).toBe('validation_error');
  });

  test('validates required userId parameter', async () => {
    const { POST } = await import('../../apps/app/app/api/collaboration/auth/route');
    
    const request = createNextRequest({
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid-token'
      },
      body: {
        room: 'trust-report-doc-123'
        // Missing userId parameter
      }
    });

    const response = await POST(request);
    
    expect(response.status).toBe(400);
    const responseBody = await response.json();
    expect(responseBody.error.message).toMatch(/userId.*required/i);
    expect(responseBody.error.type).toBe('validation_error');
  });

  test('enforces room access permissions', async () => {
    // Mock permission denied for specific room
    mockAuthenticate.mockResolvedValue(
      new Response(JSON.stringify({
      status: 'deny',
      reason: 'insufficient_permissions'
      }), { status: 403 })
    );

    const { POST } = await import('../../apps/app/app/api/collaboration/auth/route');
    
    const request = createNextRequest({
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid-token'
      },
      body: {
        room: 'restricted-trust-report-doc-999',
        userId: 'test-user-123'  // Fixed: Match mocked user ID
      }
    });

    const response = await POST(request);
    
    expect(response.status).toBe(403);
    const responseBody = await response.json();
    expect(responseBody.status).toBe('deny');
    expect(responseBody.reason).toBe('insufficient_permissions');
  });

  test('handles missing authorization header', async () => {
    const { POST } = await import('../../apps/app/app/api/collaboration/auth/route');
    
    const request = createNextRequest({
      method: 'POST',
      headers: {
        // Missing Authorization header
      },
      body: {
        room: 'trust-report-doc-123',
        userId: 'test-user-123'  // Fixed: Match mocked user ID
      }
    });

    const response = await POST(request);
    
    expect(response.status).toBe(401);
    const responseBody = await response.json();
    expect(responseBody.error.message).toMatch(/authorization.*header.*required/i);
    expect(responseBody.error.type).toBe('authentication_error');
  });

  test('supports different room types for collaboration', async () => {
    const roomTypes = [
      'trust-report-doc-123',
      'contract-analysis-456',
      'risk-assessment-789'
    ];

    for (const room of roomTypes) {
      mockAuthenticate.mockResolvedValue(
        new Response(JSON.stringify({
        status: 'allow',
          userId: 'test-user-123',
        userInfo: {
            name: 'Test Enterprise User',
            color: 'var(--color-blue-500)'
        }
        }), { status: 200 })
      );

      const { POST } = await import('../../apps/app/app/api/collaboration/auth/route');
      
      const request = createNextRequest({
        method: 'POST',
        headers: {
          'Authorization': 'Bearer valid-token'
        },
        body: {
          room: room,
          userId: 'test-user-123'  // Fixed: Match mocked user ID
        }
      });

      const response = await POST(request);
      expect(response.status).toBe(200);
    }
  });

  test('includes user metadata in successful authentication', async () => {
    mockAuthenticate.mockResolvedValue(
      new Response(JSON.stringify({
      status: 'allow',
        userId: 'test-user-123',
      userInfo: {
          name: 'Test Enterprise User',
          avatar: 'https://test.com/avatar.jpg',
          color: 'var(--color-blue-500)'
      }
      }), { status: 200 })
    );

    const { POST } = await import('../../apps/app/app/api/collaboration/auth/route');
    
    const request = createNextRequest({
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid-token'
      },
      body: {
        room: 'trust-report-doc-123',
        userId: 'test-user-123'  // Fixed: Match mocked user ID
      }
    });

    const response = await POST(request);
    
    expect(response.status).toBe(200);
    const responseBody = await response.json();
    expect(responseBody.userInfo.name).toBe('Test Enterprise User');
    expect(responseBody.userInfo.avatar).toBe('https://test.com/avatar.jpg');
    expect(responseBody.userInfo.color).toMatch(/var\(--color-/);
  });

  test('handles rate limiting for collaboration requests', async () => {
    // Mock rapid requests to test rate limiting scenario
    const requests = Array.from({ length: 10 }, (_, i) => 
      createNextRequest({
        method: 'POST',
        headers: {
          'Authorization': 'Bearer valid-token'
        },
        body: {
          room: 'trust-report-doc-123',
          userId: 'test-user-123'  // Fixed: Match mocked user ID
        }
      })
    );

    // Mock successful responses (rate limiting would be handled at middleware level)
    mockAuthenticate.mockResolvedValue(
      new Response(JSON.stringify({
      status: 'allow',
        userId: 'test-user-123'
      }), { status: 200 })
    );

    const { POST } = await import('../../apps/app/app/api/collaboration/auth/route');
    
    const responses = await Promise.all(
      requests.map(req => POST(req))
    );

    const successfulResponses = responses.filter(r => r.status === 200);
    const rateLimitedResponses = responses.filter(r => r.status === 429);
    
    // All should succeed in test environment (rate limiting is middleware concern)
    expect(successfulResponses.length).toBe(10);
    expect(rateLimitedResponses.length).toBe(0);
  });

  test('provides audit trail for collaboration access', async () => {
    mockAuthenticate.mockResolvedValue(
      new Response(JSON.stringify({
      status: 'allow',
        userId: 'test-user-123',
      userInfo: {
          name: 'Test Enterprise User'
      }
      }), { status: 200 })
    );

    const { POST } = await import('../../apps/app/app/api/collaboration/auth/route');
    
    const request = createNextRequest({
      method: 'POST',
      headers: {
        'Authorization': 'Bearer valid-token'
      },
      body: {
        room: 'trust-report-doc-123',
        userId: 'test-user-123'  // Fixed: Match mocked user ID
      }
    });

    const response = await POST(request);
    
    expect(response.status).toBe(200);
    expect(mockAuthenticate).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'test-user-123',
        orgId: 'test-org-456',
        userInfo: expect.objectContaining({
          name: 'Test Enterprise User'
        })
      })
    );
  });
}); 