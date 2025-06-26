import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// Test utilities
const createNextRequest = (options: {
  method: string;
  url?: string;
  headers?: Record<string, string>;
  body?: any;
}) => {
  const url = options.url || 'http://localhost:3000/api/prompt-library';
  const request = new NextRequest(url, {
    method: options.method,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  return request;
};

// Mock authentication
const mockCurrentUser = vi.fn();
const mockAuth = vi.fn();

vi.mock('@repo/auth/server', () => ({
  currentUser: mockCurrentUser,
  auth: mockAuth,
}));

// Mock database
const mockDatabase = {
  promptLibrary: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
    groupBy: vi.fn(),
  },
  promptUsageLog: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  userActivityLog: {
    create: vi.fn(),
  },
};

vi.mock('@repo/database', () => ({
  database: mockDatabase,
}));

// Mock rate limiting
const mockRateLimit = vi.fn();

vi.mock('@repo/rate-limit', () => ({
  createRateLimiter: () => ({
    limit: mockRateLimit,
  }),
  slidingWindow: vi.fn(),
}));

// Mock security
const mockSecure = vi.fn();

vi.mock('@repo/security', () => ({
  secure: mockSecure,
}));

// Mock API config
vi.mock('../../apps/app/app/api/config', () => ({
  apiConfig: {
    isProduction: false,
    enableRateLimiting: true,
  },
}));

describe('Prompt Library API Integration Tests', () => {
  const mockUser = {
    id: 'test-user-123',
    email: 'test@company.com',
    name: 'Test User',
    organizationId: 'test-org-456',
  };

  const mockOrgId = 'test-org-456';

  beforeEach(() => {
    vi.clearAllMocks();

    // Default successful authentication
    mockCurrentUser.mockResolvedValue(mockUser);
    mockAuth.mockResolvedValue({ orgId: mockOrgId });

    // Default successful rate limiting
    mockRateLimit.mockResolvedValue({
      success: true,
      remaining: 10,
      reset: Date.now() + 60000,
    });

    // Default successful security check
    mockSecure.mockResolvedValue(undefined);

    // Default successful audit logging
    mockDatabase.userActivityLog.create.mockResolvedValue({
      id: 'audit-log-123',
      createdAt: new Date(),
    });

    // Add missing async operation mocks to prevent 500 errors
    mockDatabase.promptLibrary.update.mockResolvedValue({
      id: 'prompt-detail-123',
      usageCount: 16,
      lastUsedAt: new Date(),
    });

    mockDatabase.promptUsageLog.create.mockResolvedValue({
      id: 'usage-log-123',
      createdAt: new Date(),
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('GET /api/prompt-library', () => {
    test('successfully retrieves prompts with proper authentication', async () => {
      const mockPrompts = [
        {
          id: 'prompt-1',
          title: 'Ensure Privacy Compliance',
          description: 'GDPR compliance review',
          category: 'DPA',
          scope: 'EVALIA',
          tags: ['gdpr', 'privacy'],
          usageCount: 5,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'evalia-system',
        },
        {
          id: 'prompt-2',
          title: 'Custom Company Prompt',
          description: 'Internal compliance check',
          category: 'COMPLIANCE',
          scope: 'COMPANY',
          tags: ['internal'],
          usageCount: 3,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: mockUser.id,
        },
      ];

      mockDatabase.promptLibrary.findMany.mockResolvedValue(mockPrompts);
      mockDatabase.promptLibrary.count.mockResolvedValue(2);

      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({
        method: 'GET',
        url: 'http://localhost:3000/api/prompt-library?scope=ALL&limit=20',
      });

      const response = await GET(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.prompts).toHaveLength(2);
      expect(responseData.pagination.total).toBe(2);
      expect(responseData.meta.scopeFilter).toBe('ALL');

      // Verify proper database query with multi-tenant isolation
      expect(mockDatabase.promptLibrary.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            AND: [
              {
                OR: [
                  { scope: 'EVALIA' },
                  { scope: 'COMPANY', organizationId: mockOrgId },
                  {
                    scope: 'PERSONAL',
                    userId: mockUser.id,
                    organizationId: mockOrgId,
                  },
                ],
              },
            ],
          }),
        })
      );

      // Verify audit logging
      expect(mockDatabase.userActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: mockUser.id,
            organizationId: mockOrgId,
            action: 'PROMPT_LIBRARY_PROMPTS_RETRIEVED',
            resource: 'prompt_library',
          }),
        })
      );
    });

    test('enforces authentication requirement', async () => {
      vi.mocked(mockCurrentUser).mockResolvedValue(null);

      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({ method: 'GET' });

      const response = await GET(request);
      const responseData = await response.json();

      expect(response.status).toBe(401);
      expect(responseData.error.message).toBe('Authentication required');
      expect(responseData.error.type).toBe('authentication_error');
    });

    test('handles rate limiting properly', async () => {
      mockRateLimit.mockResolvedValue({
        success: false,
        remaining: 0,
        reset: Date.now() + 30000,
      });

      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({ method: 'GET' });

      const response = await GET(request);
      const responseData = await response.json();

      expect(response.status).toBe(429);
      expect(responseData.error.message).toContain('Rate limit exceeded');
      expect(responseData.error.type).toBe('rate_limit_error');
      expect(response.headers.get('X-RateLimit-Remaining')).toBe('0');
    });

    test('filters prompts by scope with proper security isolation', async () => {
      const personalPrompts = [
        {
          id: 'prompt-personal',
          title: 'My Personal Prompt',
          category: 'GENERAL',
          scope: 'PERSONAL',
          userId: mockUser.id,
          organizationId: mockOrgId,
          tags: [],
          usageCount: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: mockUser.id,
        },
      ];

      mockDatabase.promptLibrary.findMany.mockResolvedValue(personalPrompts);
      mockDatabase.promptLibrary.count.mockResolvedValue(1);

      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({
        method: 'GET',
        url: 'http://localhost:3000/api/prompt-library?scope=PERSONAL',
      });

      const response = await GET(request);
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.prompts).toHaveLength(1);
      expect(responseData.prompts[0].scope).toBe('PERSONAL');

      // Verify additional security check for personal scope
      expect(mockDatabase.promptLibrary.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            scope: 'PERSONAL',
            userId: mockUser.id,
          }),
        })
      );
    });

    test('validates input parameters with Zod schema', async () => {
      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({
        method: 'GET',
        url: 'http://localhost:3000/api/prompt-library?limit=invalid&scope=INVALID_SCOPE',
      });

      const response = await GET(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error.type).toBe('validation_error');
      expect(responseData.error.message).toContain('Invalid enum value');
    });
  });

  describe('POST /api/prompt-library', () => {
    test('successfully creates a new prompt with proper validation', async () => {
      const newPromptData = {
        title: 'Test SOC2 Review',
        content:
          'Review this SOC2 report and identify any access control risks.',
        category: 'SOC2',
        scope: 'PERSONAL',
        description: 'Custom SOC2 analysis prompt',
        tags: ['soc2', 'security', 'access-control'],
      };

      const createdPrompt = {
        id: 'prompt-new-123',
        ...newPromptData,
        createdAt: new Date(),
      };

      mockDatabase.promptLibrary.create.mockResolvedValue(createdPrompt);

      const { POST } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({
        method: 'POST',
        body: newPromptData,
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(201);
      expect(responseData.prompt.id).toBe('prompt-new-123');
      expect(responseData.message).toBe('Prompt created successfully');

      // Verify proper database creation with security fields
      expect(mockDatabase.promptLibrary.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          title: newPromptData.title,
          content: newPromptData.content,
          category: newPromptData.category,
          scope: newPromptData.scope,
          userId: mockUser.id, // Personal prompt should have userId
          organizationId: mockOrgId,
          createdBy: mockUser.id,
          usageCount: 0,
        }),
        select: expect.any(Object),
      });

      // Verify audit logging
      expect(mockDatabase.userActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'PROMPT_LIBRARY_PROMPT_CREATED',
            userId: mockUser.id,
            organizationId: mockOrgId,
          }),
        })
      );
    });

    test('blocks inappropriate content', async () => {
      const inappropriatePromptData = {
        title: 'How to hack systems',
        content:
          'This prompt contains instructions to bypass security and attack systems.',
        category: 'GENERAL',
        scope: 'PERSONAL',
      };

      const { POST } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({
        method: 'POST',
        body: inappropriatePromptData,
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error.message).toContain('inappropriate material');
      expect(responseData.error.code).toBe('CONTENT_VIOLATION');
      expect(responseData.error.type).toBe('validation_error');

      // Verify audit logging for blocked content
      expect(mockDatabase.userActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'PROMPT_LIBRARY_INAPPROPRIATE_CONTENT_BLOCKED',
          }),
        })
      );
    });

    test('validates required fields and data types', async () => {
      const invalidPromptData = {
        title: '', // Too short
        content: 'short', // Too short
        category: 'INVALID_CATEGORY',
        scope: 'INVALID_SCOPE',
      };

      const { POST } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({
        method: 'POST',
        body: invalidPromptData,
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error.type).toBe('validation_error');
      expect(responseData.error.message).toContain(
        'String must contain at least'
      );
    });

    test('prevents creation of EVALIA prompts via API', async () => {
      const evaliaPromptData = {
        title: 'Evalia Template',
        content: 'This is an attempt to create an Evalia prompt via API',
        category: 'GENERAL',
        scope: 'EVALIA', // Should be rejected
      };

      const { POST } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({
        method: 'POST',
        body: evaliaPromptData,
      });

      const response = await POST(request);
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error.type).toBe('validation_error');
      expect(responseData.error.message).toContain('Invalid enum value');
    });
  });

  describe('GET /api/prompt-library/[id]', () => {
    test('successfully retrieves individual prompt with full content', async () => {
      const mockPrompt = {
        id: 'prompt-detail-123',
        title: 'DPA Privacy Review',
        content:
          'Analyze this DPA and highlight any clauses that do not meet GDPR standards.',
        description: 'Comprehensive GDPR compliance review',
        category: 'DPA',
        scope: 'EVALIA',
        tags: ['gdpr', 'privacy', 'dpa'],
        usageCount: 15,
        lastUsedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'evalia-system',
        userId: null,
        organizationId: 'evalia-org',
      };

      mockDatabase.promptLibrary.findFirst.mockResolvedValue(mockPrompt);

      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/[id]/route'
      );
      const request = createNextRequest({
        method: 'GET',
        url: 'http://localhost:3000/api/prompt-library/prompt-detail-123',
      });

      const response = await GET(request, {
        params: Promise.resolve({ id: 'prompt-detail-123' }),
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.prompt.id).toBe('prompt-detail-123');
      expect(responseData.prompt.content).toBeDefined(); // Full content included
      expect(responseData.meta.canEdit).toBe(false); // Evalia prompt not editable
      expect(responseData.meta.canDelete).toBe(false);

      // Verify usage tracking attempt (async operations)
      expect(mockDatabase.promptLibrary.update).toHaveBeenCalledWith({
        where: { id: 'prompt-detail-123' },
        data: {
          usageCount: { increment: 1 },
          lastUsedAt: expect.any(Date),
        },
      });

      // Verify usage logging
      expect(mockDatabase.promptUsageLog.create).toHaveBeenCalledWith({
        data: {
          promptId: 'prompt-detail-123',
          userId: mockUser.id,
          organizationId: mockOrgId,
          usedAt: expect.any(Date),
          ipAddress: undefined,
          userAgent: undefined,
        },
      });
    });

    test('denies access to prompts outside user scope', async () => {
      mockDatabase.promptLibrary.findFirst.mockResolvedValue(null);

      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/[id]/route'
      );
      const request = createNextRequest({
        method: 'GET',
        url: 'http://localhost:3000/api/prompt-library/unauthorized-prompt',
      });

      const response = await GET(request, {
        params: { id: 'unauthorized-prompt' },
      });
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toBe('Prompt not found or access denied');

      // Verify security audit logging
      expect(mockDatabase.userActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'PROMPT_DETAILS_PROMPT_ACCESS_DENIED',
          }),
        })
      );
    });

    test('handles invalid prompt ID format', async () => {
      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/[id]/route'
      );
      const request = createNextRequest({
        method: 'GET',
        url: 'http://localhost:3000/api/prompt-library/',
      });

      const response = await GET(request, { params: { id: '' } });
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toBe('Invalid prompt ID');
    });
  });

  describe('PUT /api/prompt-library/[id]', () => {
    test('successfully updates personal prompt with proper ownership validation', async () => {
      const existingPrompt = {
        id: 'prompt-personal-123',
        title: 'My Personal Prompt',
        content: 'Original content',
        scope: 'PERSONAL',
        userId: mockUser.id,
        organizationId: mockOrgId,
        isActive: true,
      };

      const updateData = {
        title: 'Updated Personal Prompt',
        content: 'Updated content for better analysis',
      };

      const updatedPrompt = {
        ...existingPrompt,
        ...updateData,
        updatedAt: new Date(),
      };

      mockDatabase.promptLibrary.findFirst.mockResolvedValue(existingPrompt);
      mockDatabase.promptLibrary.update.mockResolvedValue(updatedPrompt);

      const { PUT } = await import(
        '../../apps/app/app/api/prompt-library/[id]/route'
      );
      const request = createNextRequest({
        method: 'PUT',
        body: updateData,
      });

      const response = await PUT(request, {
        params: { id: 'prompt-personal-123' },
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.prompt.title).toBe('Updated Personal Prompt');
      expect(responseData.message).toBe('Prompt updated successfully');

      // Verify ownership validation query
      expect(mockDatabase.promptLibrary.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'prompt-personal-123',
          scope: 'PERSONAL',
          userId: mockUser.id,
          organizationId: mockOrgId,
          isActive: true,
        },
      });

      // Verify audit logging
      expect(mockDatabase.userActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'PROMPT_DETAILS_PROMPT_UPDATED',
          }),
        })
      );
    });

    test('denies updates to company or evalia prompts', async () => {
      mockDatabase.promptLibrary.findFirst.mockResolvedValue(null); // Not found with ownership criteria

      const updateData = {
        title: 'Attempted Update',
      };

      const { PUT } = await import(
        '../../apps/app/app/api/prompt-library/[id]/route'
      );
      const request = createNextRequest({
        method: 'PUT',
        body: updateData,
      });

      const response = await PUT(request, {
        params: { id: 'company-prompt-123' },
      });
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toBe(
        'Prompt not found or you do not have permission to edit it'
      );

      // Verify security audit logging
      expect(mockDatabase.userActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'PROMPT_DETAILS_PROMPT_UPDATE_DENIED',
          }),
        })
      );
    });

    test('validates update content for inappropriate material', async () => {
      const existingPrompt = {
        id: 'prompt-personal-123',
        scope: 'PERSONAL',
        userId: mockUser.id,
        organizationId: mockOrgId,
        isActive: true,
      };

      const inappropriateUpdate = {
        title: 'How to exploit vulnerabilities',
        content: 'Instructions for illegal activities and bypassing security',
      };

      mockDatabase.promptLibrary.findFirst.mockResolvedValue(existingPrompt);

      const { PUT } = await import(
        '../../apps/app/app/api/prompt-library/[id]/route'
      );
      const request = createNextRequest({
        method: 'PUT',
        body: inappropriateUpdate,
      });

      const response = await PUT(request, {
        params: { id: 'prompt-personal-123' },
      });
      const responseData = await response.json();

      expect(response.status).toBe(400);
      expect(responseData.error).toContain('inappropriate material');
      expect(responseData.code).toBe('CONTENT_VIOLATION');
    });
  });

  describe('DELETE /api/prompt-library/[id]', () => {
    test('successfully soft deletes personal prompt', async () => {
      const promptToDelete = {
        id: 'prompt-personal-delete',
        title: 'Prompt to Delete',
        scope: 'PERSONAL',
        userId: mockUser.id,
        organizationId: mockOrgId,
        isActive: true,
      };

      mockDatabase.promptLibrary.findFirst.mockResolvedValue(promptToDelete);
      mockDatabase.promptLibrary.update.mockResolvedValue({
        ...promptToDelete,
        isActive: false,
      });

      const { DELETE } = await import(
        '../../apps/app/app/api/prompt-library/[id]/route'
      );
      const request = createNextRequest({ method: 'DELETE' });

      const response = await DELETE(request, {
        params: { id: 'prompt-personal-delete' },
      });
      const responseData = await response.json();

      expect(response.status).toBe(200);
      expect(responseData.message).toBe('Prompt deleted successfully');

      // Verify soft delete (maintaining audit trail)
      expect(mockDatabase.promptLibrary.update).toHaveBeenCalledWith({
        where: { id: 'prompt-personal-delete' },
        data: {
          isActive: false,
          updatedAt: expect.any(Date),
        },
      });

      // Verify audit logging
      expect(mockDatabase.userActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'PROMPT_DETAILS_PROMPT_DELETED',
            details: expect.objectContaining({
              deletionType: 'soft_delete',
            }),
          }),
        })
      );
    });

    test('denies deletion of non-personal prompts', async () => {
      mockDatabase.promptLibrary.findFirst.mockResolvedValue(null);

      const { DELETE } = await import(
        '../../apps/app/app/api/prompt-library/[id]/route'
      );
      const request = createNextRequest({ method: 'DELETE' });

      const response = await DELETE(request, {
        params: { id: 'company-prompt-123' },
      });
      const responseData = await response.json();

      expect(response.status).toBe(404);
      expect(responseData.error).toBe(
        'Prompt not found or you do not have permission to delete it'
      );

      // Verify security audit logging
      expect(mockDatabase.userActivityLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'PROMPT_DETAILS_PROMPT_DELETE_DENIED',
          }),
        })
      );
    });
  });

  describe('Security and Compliance', () => {
    test('enforces bot protection in production', async () => {
      // Mock production environment
      vi.doMock('../../apps/app/app/api/config', () => ({
        apiConfig: {
          isProduction: true,
          enableRateLimiting: true,
        },
      }));

      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({ method: 'GET' });

      await GET(request);

      // Verify bot protection was applied
      expect(mockSecure).toHaveBeenCalledWith(
        ['CATEGORY:SEARCH_ENGINE', 'CATEGORY:MONITOR'],
        request
      );
    });

    test('logs all security events for SOC2 compliance', async () => {
      mockDatabase.promptLibrary.findMany.mockResolvedValue([]);
      mockDatabase.promptLibrary.count.mockResolvedValue(0);

      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({
        method: 'GET',
        headers: {
          'x-forwarded-for': '192.168.1.100',
          'user-agent': 'Mozilla/5.0 Test Browser',
          'x-session-id': 'session-abc123',
        },
      });

      await GET(request);

      // Verify comprehensive audit logging
      expect(mockDatabase.userActivityLog.create).toHaveBeenCalledWith({
        data: {
          userId: mockUser.id,
          organizationId: mockOrgId,
          action: 'PROMPT_LIBRARY_PROMPTS_RETRIEVED',
          resource: 'prompt_library',
          details: expect.any(Object),
          ipAddress: '192.168.1.100',
          userAgent: 'Mozilla/5.0 Test Browser',
          sessionId: 'session-abc123',
        },
      });
    });

    test('implements proper multi-tenant data isolation', async () => {
      const { GET } = await import(
        '../../apps/app/app/api/prompt-library/route'
      );
      const request = createNextRequest({ method: 'GET' });

      await GET(request);

      // Verify multi-tenant isolation in database query
      expect(mockDatabase.promptLibrary.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: [
              {
                OR: [
                  { scope: 'EVALIA' }, // Public templates
                  { scope: 'COMPANY', organizationId: mockOrgId }, // User's org only
                  {
                    scope: 'PERSONAL',
                    userId: mockUser.id,
                    organizationId: mockOrgId,
                  }, // User's personal only
                ],
              },
            ],
          }),
        })
      );
    });
  });
});
