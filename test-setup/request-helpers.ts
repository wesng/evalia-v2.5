import { vi } from 'vitest';

/**
 * Create a proper Next.js Request object for API testing
 * Fixes the "req.json is not a function" error in integration tests
 */
export const createNextRequest = (options: {
  method: string;
  body?: any;
  headers?: Record<string, string>;
  url?: string;
}) => {
  const url = options.url || 'http://localhost:3000/api/test';
  
  // Create a proper Request object with json() method
  const request = new Request(url, {
    method: options.method,
    body: options.body ? JSON.stringify(options.body) : undefined,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  return request;
};

/**
 * Create a mock request for testing with node-mocks-http compatibility
 * Alternative approach that maintains compatibility with existing patterns
 */
export const createMockRequest = (options: {
  method: string;
  body?: any;
  headers?: Record<string, string>;
  url?: string;
}) => {
  const mockReq = {
    method: options.method,
    headers: {
      'content-type': 'application/json',
      ...options.headers,
    },
    body: options.body,
    url: options.url || '/api/test',
    
    // Add the missing json() method that Next.js expects
    json: vi.fn().mockResolvedValue(options.body || {}),
    
    // Add other common Request methods
    text: vi.fn().mockResolvedValue(JSON.stringify(options.body || {})),
    formData: vi.fn().mockResolvedValue(new FormData()),
    arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(0)),
    blob: vi.fn().mockResolvedValue(new Blob()),
  };

  return mockReq as any;
};

/**
 * Enhanced request creator that works with both approaches
 * Use this for maximum compatibility
 */
export const createTestRequest = (options: {
  method: string;
  body?: any;
  headers?: Record<string, string>;
  url?: string;
}) => {
  // Try native Request first (preferred for Next.js)
  try {
    return createNextRequest(options);
  } catch (error) {
    // Fallback to mock request if native fails
    console.warn('Falling back to mock request due to:', error);
    return createMockRequest(options);
  }
}; 