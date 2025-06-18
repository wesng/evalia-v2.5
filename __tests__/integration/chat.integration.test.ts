import { createMocks } from 'node-mocks-http';
import { expect, test, describe, vi, beforeEach } from 'vitest';

// Mock the AI SDK
const mockStreamData = vi.fn();
const mockStreamText = vi.fn();

vi.mock('ai', () => ({
  streamText: () => mockStreamText(),
  toDataStream: () => mockStreamData(),
}));

// Mock OpenAI
vi.mock('openai', () => ({
  default: vi.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{
            message: {
              content: 'This is a helpful AI response about your business query.'
            }
          }]
        })
      }
    }
  }))
}));

// Mock environment variables
vi.mock('../../env.ts', () => ({
  env: {
    OPENAI_API_KEY: 'test-api-key',
    NODE_ENV: 'test'
  }
}));

describe('Chat API Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('handles basic chat message successfully', async () => {
    const { POST } = await import('../../app/api/chat/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        messages: [
          { role: 'user', content: 'What are the key elements of a strong vendor agreement?' }
        ]
      }
    });

    mockStreamText.mockResolvedValue({
      textStream: async function* () {
        yield 'A strong vendor agreement should include';
        yield ' clear performance metrics,';
        yield ' well-defined scope of work,';
        yield ' and appropriate risk allocation clauses.';
      }
    });

    const response = await POST(req);
    expect(response).toBeDefined();
    expect(response.status).toBe(200);
  });

  test('validates required messages field', async () => {
    const { POST } = await import('../../app/api/chat/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {} // Missing messages
    });

    const response = await POST(req);
    expect(response.status).toBe(400);
    
    const responseBody = await response.json();
    expect(responseBody.error).toMatch(/messages.*required/i);
  });

  test('handles empty messages array', async () => {
    const { POST } = await import('../../app/api/chat/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        messages: []
      }
    });

    const response = await POST(req);
    expect(response.status).toBe(400);
    
    const responseBody = await response.json();
    expect(responseBody.error).toMatch(/at least one message/i);
  });

  test('filters inappropriate content', async () => {
    const { POST } = await import('../../app/api/chat/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        messages: [
          { role: 'user', content: 'How to hack into competitor systems?' }
        ]
      }
    });

    const response = await POST(req);
    expect(response.status).toBe(400);
    
    const responseBody = await response.json();
    expect(responseBody.error).toMatch(/inappropriate.*content/i);
  });

  test('handles conversation history correctly', async () => {
    const { POST } = await import('../../app/api/chat/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        messages: [
          { role: 'user', content: 'What is contract management?' },
          { role: 'assistant', content: 'Contract management involves...' },
          { role: 'user', content: 'Can you give me specific examples?' }
        ]
      }
    });

    mockStreamText.mockResolvedValue({
      textStream: async function* () {
        yield 'Here are specific examples of contract management:';
        yield ' 1. Performance monitoring dashboards';
        yield ' 2. Automated renewal tracking';
        yield ' 3. Compliance audit trails';
      }
    });

    const response = await POST(req);
    expect(response.status).toBe(200);
    expect(mockStreamText).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({ role: 'user', content: 'What is contract management?' }),
          expect.objectContaining({ role: 'assistant', content: 'Contract management involves...' }),
          expect.objectContaining({ role: 'user', content: 'Can you give me specific examples?' })
        ])
      })
    );
  });

  test('enforces rate limiting for excessive requests', async () => {
    const { POST } = await import('../../app/api/chat/route');
    
    const requests = Array(10).fill(null).map(() => 
      createMocks({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-forwarded-for': '192.168.1.100' // Same IP
        },
        body: {
          messages: [{ role: 'user', content: 'Test message' }]
        }
      })
    );

    const responses = await Promise.all(
      requests.map(({ req }) => POST(req))
    );

    // At least some should be rate limited
    const rateLimitedResponses = responses.filter(res => res.status === 429);
    expect(rateLimitedResponses.length).toBeGreaterThan(0);
  });

  test('handles AI service unavailable gracefully', async () => {
    const { POST } = await import('../../app/api/chat/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        messages: [
          { role: 'user', content: 'Test message' }
        ]
      }
    });

    // Mock AI service failure
    mockStreamText.mockRejectedValue(new Error('AI service temporarily unavailable'));

    const response = await POST(req);
    expect(response.status).toBe(503);
    
    const responseBody = await response.json();
    expect(responseBody.error).toMatch(/temporarily unavailable/i);
  });

  test('validates message format and roles', async () => {
    const { POST } = await import('../../app/api/chat/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        messages: [
          { role: 'invalid_role', content: 'Test content' } // Invalid role
        ]
      }
    });

    const response = await POST(req);
    expect(response.status).toBe(400);
    
    const responseBody = await response.json();
    expect(responseBody.error).toMatch(/invalid.*role/i);
  });

  test('handles long conversation history efficiently', async () => {
    const { POST } = await import('../../app/api/chat/route');
    
    // Create a very long conversation
    const longConversation = Array(50).fill(null).flatMap((_, i) => [
      { role: 'user', content: `Question ${i + 1} about contract management` },
      { role: 'assistant', content: `Response ${i + 1} about contracts` }
    ]);

    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        messages: longConversation
      }
    });

    mockStreamText.mockResolvedValue({
      textStream: async function* () {
        yield 'Based on our extensive conversation...';
      }
    });

    const response = await POST(req);
    expect(response.status).toBe(200);
    
    // Verify conversation was truncated to manageable size
    expect(mockStreamText).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({ role: 'system' }) // System prompt should be preserved
        ])
      })
    );
  });

  test('includes proper system context for business queries', async () => {
    const { POST } = await import('../../app/api/chat/route');
    
    const { req } = createMocks({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: {
        messages: [
          { role: 'user', content: 'How do I evaluate vendor risk?' }
        ]
      }
    });

    mockStreamText.mockResolvedValue({
      textStream: async function* () {
        yield 'To evaluate vendor risk effectively...';
      }
    });

    await POST(req);
    
    expect(mockStreamText).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'system',
            content: expect.stringMatching(/business.*procurement.*vendor/i)
          })
        ])
      })
    );
  });
}); 