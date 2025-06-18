import { vi } from 'vitest';

// Mock environment variables for integration tests
Object.assign(process.env, {
  NODE_ENV: 'test',
  NEXTAUTH_SECRET: 'test-secret-integration',
  OPENAI_API_KEY: 'test-openai-key',
  BLOB_READ_WRITE_TOKEN: 'test-blob-token',
});

// Mock external dependencies
vi.mock('@repo/storage', () => ({
  storage: {
    upload: vi.fn().mockResolvedValue({ 
      url: 'https://test-storage.example.com/test-file.pdf' 
    }),
    delete: vi.fn().mockResolvedValue(true),
  },
}));

// Mock AI SDK
vi.mock('@ai-sdk/openai', () => ({
  openai: vi.fn().mockReturnValue({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{
            message: {
              content: 'Mock AI response'
            }
          }]
        })
      }
    }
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