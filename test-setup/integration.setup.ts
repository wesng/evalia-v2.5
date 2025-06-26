import { afterEach, beforeEach, vi } from 'vitest';

// Mock environment variables for integration tests
Object.assign(process.env, {
  NODE_ENV: 'test',
  NEXTAUTH_SECRET: 'test-secret-integration',
  OPENAI_API_KEY: 'test-openai-key',
  BLOB_READ_WRITE_TOKEN: 'test-blob-token',
});

// Mock external dependencies that break in test environment
vi.mock('@repo/storage', () => ({
  storage: {
    upload: vi
      .fn()
      .mockResolvedValue({ url: 'https://test.com/uploaded-file.pdf' }),
    download: vi.fn().mockResolvedValue(Buffer.from('mock file content')),
  },
}));

vi.mock('@repo/ai', () => ({
  parsePDFWithFallback: vi.fn().mockResolvedValue({
    text: 'Mock PDF content for testing',
    pages: 1,
    source: 'pdf2json',
    pageContents: ['Mock page content'],
  }),
}));

// AI SDK mock with default enterprise-ready implementation
export const mockStreamText = vi.fn().mockResolvedValue({
  textStream: async function* () {
    yield 'Mock AI response for testing';
  },
  toDataStreamResponse: () => new Response('Mock response', { status: 200 }),
});

vi.mock('ai', () => ({
  streamText: mockStreamText,
}));

// Mock server-only modules for testing environment
if (process.env.NODE_ENV === 'test') {
  // Mock the server-only constraint
  vi.mock('server-only', () => ({}));

  // Mock Clerk auth server functions with comprehensive enterprise test data
  vi.mock('@repo/auth/server', () => ({
    auth: vi.fn(() =>
      Promise.resolve({
        userId: 'test-user-123',
        orgId: 'test-org-456',
        sessionClaims: {
          metadata: {
            role: 'admin',
            permissions: ['read', 'write', 'collaborate'],
          },
        },
      })
    ),
    currentUser: vi.fn(() =>
      Promise.resolve({
        id: 'test-user-123',
        fullName: 'Test Enterprise User',
        emailAddresses: [
          {
            emailAddress: 'test@enterprise.com',
          },
        ],
        imageUrl: 'https://test.com/avatar.jpg',
        organizationMemberships: [
          {
            organization: {
              id: 'test-org-456',
              name: 'Test Enterprise Org',
            },
            role: 'admin',
          },
        ],
      })
    ),
    clerkClient: {
      users: {
        getUser: vi.fn(() =>
          Promise.resolve({
            id: 'test-user-123',
            fullName: 'Test Enterprise User',
            emailAddresses: [{ emailAddress: 'test@enterprise.com' }],
          })
        ),
      },
    },
  }));

  // Mock collaboration auth with enterprise-ready authentication logic
  vi.mock('@repo/collaboration/auth', () => ({
    authenticate: vi.fn((params) => {
      // Simulate enterprise authentication logic
      if (!params.userId || !params.orgId) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: 'Authentication failed: missing credentials',
            }),
            { status: 401 }
          )
        );
      }

      // Simulate different authentication scenarios for comprehensive testing
      const room = params.room || 'default-room';

      if (room.includes('restricted')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              status: 'deny',
              reason: 'insufficient_permissions',
            }),
            { status: 403 }
          )
        );
      }

      return Promise.resolve(
        new Response(
          JSON.stringify({
            status: 'allow',
            userId: params.userId,
            userInfo: params.userInfo || {
              name: 'Test Enterprise User',
              color: 'var(--color-blue-500)',
            },
          }),
          { status: 200 }
        )
      );
    }),
  }));
}

// Create proper Next.js Request objects for API testing
export const createNextRequest = (options: {
  method: string;
  body?: any;
  headers?: Record<string, string>;
  url?: string;
}) => {
  const url = options.url || 'http://localhost:3000/api/test';

  return new Request(url, {
    method: options.method,
    body: options.body ? JSON.stringify(options.body) : undefined,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
};

// Global test setup
beforeEach(() => {
  // Don't clear mocks - keep implementations and reset call count manually if needed

  // Reset mock call count
  mockStreamText.mockClear();

  // Mock console to reduce noise in tests
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

// Cleanup after tests
afterEach(() => {
  vi.restoreAllMocks();
});

// Mock AI SDK
vi.mock('@ai-sdk/openai', () => ({
  openai: vi.fn().mockReturnValue({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [
            {
              message: {
                content: 'Mock AI response',
              },
            },
          ],
        }),
      },
    },
  }),
}));

// Mock Sentry
vi.mock('@sentry/nextjs', () => ({
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));

// Global fetch mock for external API calls
global.fetch = vi.fn().mockImplementation((url: string) => {
  // Mock PDF content for testing
  if (url.includes('test-storage.example.com')) {
    return Promise.resolve({
      ok: true,
      status: 200,
      headers: {
        'content-type': 'application/pdf',
      },
      buffer: () => Promise.resolve(Buffer.from('Mock PDF content')),
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
    });
  }

  return Promise.resolve({
    ok: false,
    status: 404,
    statusText: 'Not Found',
  });
});

// Console spy for integration test debugging
console.error = vi.fn();
console.warn = vi.fn();
