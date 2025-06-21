import { expect, test, describe, vi, beforeEach } from 'vitest';

// Mock error handling utilities
interface ErrorDetails {
  code: string;
  message: string;
  userMessage: string;
  shouldRetry: boolean;
  logLevel: 'error' | 'warn' | 'info';
}

class ApplicationError extends Error {
  public code: string;
  public userMessage: string;
  public shouldRetry: boolean;
  public logLevel: 'error' | 'warn' | 'info';

  constructor(details: ErrorDetails) {
    super(details.message);
    this.code = details.code;
    this.userMessage = details.userMessage;
    this.shouldRetry = details.shouldRetry;
    this.logLevel = details.logLevel;
    this.name = 'ApplicationError';
  }
}

// Error handling utilities for testing
const errorHandler = {
  handlePDFProcessingError: (error: Error): ApplicationError => {
    if (error.message.includes('malformed')) {
      return new ApplicationError({
        code: 'PDF_MALFORMED',
        message: `PDF processing failed: ${error.message}`,
        userMessage: 'The uploaded file appears to be corrupted. Please try uploading a different PDF.',
        shouldRetry: false,
        logLevel: 'error'
      });
    }
    
    if (error.message.includes('timeout')) {
      return new ApplicationError({
        code: 'PDF_TIMEOUT',
        message: `PDF processing timed out: ${error.message}`,
        userMessage: 'The document is taking longer than expected to process. Please try again.',
        shouldRetry: true,
        logLevel: 'warn'
      });
    }

    return new ApplicationError({
      code: 'PDF_UNKNOWN',
      message: `PDF processing failed: ${error.message}`,
      userMessage: 'Unable to process this document. Please contact support if this continues.',
      shouldRetry: false,
      logLevel: 'error'
    });
  },

  handleAIServiceError: (error: Error): ApplicationError => {
    if (error.message.toLowerCase().includes('rate limit')) {
      return new ApplicationError({
        code: 'AI_RATE_LIMITED',
        message: `AI service rate limited: ${error.message}`,
        userMessage: 'Too many requests. Please wait a moment and try again.',
        shouldRetry: true,
        logLevel: 'warn'
      });
    }

    if (error.message.includes('quota')) {
      return new ApplicationError({
        code: 'AI_QUOTA_EXCEEDED',
        message: `AI service quota exceeded: ${error.message}`,
        userMessage: 'Service temporarily unavailable. We are working to restore full capacity.',
        shouldRetry: false,
        logLevel: 'error'
      });
    }

    return new ApplicationError({
      code: 'AI_SERVICE_ERROR',
      message: `AI service error: ${error.message}`,
      userMessage: 'Document analysis is temporarily unavailable. Please try again later.',
      shouldRetry: true,
      logLevel: 'error'
    });
  },

  handleFileUploadError: (error: Error): ApplicationError => {
    if (error.message.includes('size')) {
      return new ApplicationError({
        code: 'FILE_TOO_LARGE',
        message: `File too large: ${error.message}`,
        userMessage: 'File size exceeds the 10MB limit. Please upload a smaller file.',
        shouldRetry: false,
        logLevel: 'info'
      });
    }

    if (error.message.includes('type')) {
      return new ApplicationError({
        code: 'FILE_INVALID_TYPE',
        message: `Invalid file type: ${error.message}`,
        userMessage: 'Only PDF files are supported. Please upload a PDF document.',
        shouldRetry: false,
        logLevel: 'info'
      });
    }

    return new ApplicationError({
      code: 'FILE_UPLOAD_FAILED',
      message: `File upload failed: ${error.message}`,
      userMessage: 'Upload failed. Please check your connection and try again.',
      shouldRetry: true,
      logLevel: 'warn'
    });
  },

  logError: vi.fn(),
  
  shouldShowToUser: (error: ApplicationError): boolean => {
    return !['AI_QUOTA_EXCEEDED', 'PDF_UNKNOWN'].includes(error.code);
  }
};

// Mock error boundary component behavior
const mockErrorBoundary = {
  state: { hasError: false, error: null, errorInfo: null },
  
  resetError: vi.fn(() => {
    mockErrorBoundary.state = { hasError: false, error: null, errorInfo: null };
  }),
  
  simulateError: (error: Error) => {
    mockErrorBoundary.state = {
      hasError: true,
      error,
      errorInfo: { componentStack: 'Component stack trace...' }
    };
  }
};

describe('Error Handling - Critical for Demos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockErrorBoundary.resetError();
  });

  describe('PDF Processing Error Handling', () => {
    test('handles malformed PDF gracefully', () => {
      const originalError = new Error('PDF malformed: invalid header');
      const appError = errorHandler.handlePDFProcessingError(originalError);
      
      expect(appError.code).toBe('PDF_MALFORMED');
      expect(appError.userMessage).toMatch(/corrupted.*try uploading a different PDF/i);
      expect(appError.shouldRetry).toBe(false);
      expect(appError.logLevel).toBe('error');
    });

    test('handles PDF processing timeout with retry option', () => {
      const originalError = new Error('PDF processing timeout after 30 seconds');
      const appError = errorHandler.handlePDFProcessingError(originalError);
      
      expect(appError.code).toBe('PDF_TIMEOUT');
      expect(appError.userMessage).toMatch(/taking longer.*try again/i);
      expect(appError.shouldRetry).toBe(true);
      expect(appError.logLevel).toBe('warn');
    });

    test('handles unknown PDF errors with fallback message', () => {
      const originalError = new Error('Unexpected PDF processing error');
      const appError = errorHandler.handlePDFProcessingError(originalError);
      
      expect(appError.code).toBe('PDF_UNKNOWN');
      expect(appError.userMessage).toMatch(/contact support/i);
      expect(appError.shouldRetry).toBe(false);
    });
  });

  describe('AI Service Error Handling', () => {
    test('handles rate limiting with appropriate user message', () => {
      const originalError = new Error('Rate limit exceeded: 60 requests per minute');
      const appError = errorHandler.handleAIServiceError(originalError);
      
      expect(appError.code).toBe('AI_RATE_LIMITED');
      expect(appError.userMessage).toMatch(/too many requests.*wait.*try again/i);
      expect(appError.shouldRetry).toBe(true);
      expect(appError.logLevel).toBe('warn');
    });

    test('handles quota exceeded without retry', () => {
      const originalError = new Error('Monthly quota exceeded');
      const appError = errorHandler.handleAIServiceError(originalError);
      
      expect(appError.code).toBe('AI_QUOTA_EXCEEDED');
      expect(appError.userMessage).toMatch(/temporarily unavailable.*working to restore/i);
      expect(appError.shouldRetry).toBe(false);
      expect(appError.logLevel).toBe('error');
    });

    test('handles general AI service errors with retry', () => {
      const originalError = new Error('OpenAI API connection failed');
      const appError = errorHandler.handleAIServiceError(originalError);
      
      expect(appError.code).toBe('AI_SERVICE_ERROR');
      expect(appError.userMessage).toMatch(/temporarily unavailable.*try again later/i);
      expect(appError.shouldRetry).toBe(true);
    });
  });

  describe('File Upload Error Handling', () => {
    test('handles file size limit errors', () => {
      const originalError = new Error('File size exceeds 10MB limit');
      const appError = errorHandler.handleFileUploadError(originalError);
      
      expect(appError.code).toBe('FILE_TOO_LARGE');
      expect(appError.userMessage).toMatch(/exceeds.*10MB.*smaller file/i);
      expect(appError.shouldRetry).toBe(false);
      expect(appError.logLevel).toBe('info');
    });

    test('handles invalid file type errors', () => {
      const originalError = new Error('Invalid file type: application/msword');
      const appError = errorHandler.handleFileUploadError(originalError);
      
      expect(appError.code).toBe('FILE_INVALID_TYPE');
      expect(appError.userMessage).toMatch(/only PDF files.*upload a PDF/i);
      expect(appError.shouldRetry).toBe(false);
    });

    test('handles general upload failures with retry option', () => {
      const originalError = new Error('Network connection failed');
      const appError = errorHandler.handleFileUploadError(originalError);
      
      expect(appError.code).toBe('FILE_UPLOAD_FAILED');
      expect(appError.userMessage).toMatch(/check.*connection.*try again/i);
      expect(appError.shouldRetry).toBe(true);
    });
  });

  describe('Error Visibility and User Experience', () => {
    test('determines which errors should be shown to users', () => {
      const visibleError = new ApplicationError({
        code: 'PDF_MALFORMED',
        message: 'Internal error',
        userMessage: 'User-friendly message',
        shouldRetry: false,
        logLevel: 'error'
      });

      const hiddenError = new ApplicationError({
        code: 'AI_QUOTA_EXCEEDED',
        message: 'Internal quota error',
        userMessage: 'Should not show specific quota details',
        shouldRetry: false,
        logLevel: 'error'
      });

      expect(errorHandler.shouldShowToUser(visibleError)).toBe(true);
      expect(errorHandler.shouldShowToUser(hiddenError)).toBe(false);
    });

    test('logs errors with appropriate level and context', () => {
      const error = new ApplicationError({
        code: 'PDF_TIMEOUT',
        message: 'PDF processing timeout',
        userMessage: 'Document taking too long',
        shouldRetry: true,
        logLevel: 'warn'
      });

      errorHandler.logError(error, { userId: 'user-123', documentId: 'doc-456' });

      expect(errorHandler.logError).toHaveBeenCalledWith(
        error,
        expect.objectContaining({
          userId: 'user-123',
          documentId: 'doc-456'
        })
      );
    });
  });

  describe('Error Boundary Behavior', () => {
    test('error boundary catches component errors', () => {
      const componentError = new Error('Component failed to render');
      
      mockErrorBoundary.simulateError(componentError);
      
      expect(mockErrorBoundary.state.hasError).toBe(true);
      expect(mockErrorBoundary.state.error).toBe(componentError);
      expect(mockErrorBoundary.state.errorInfo).toBeDefined();
    });

    test('error boundary can be reset after error', () => {
      mockErrorBoundary.simulateError(new Error('Test error'));
      expect(mockErrorBoundary.state.hasError).toBe(true);
      
      mockErrorBoundary.resetError();
      expect(mockErrorBoundary.state.hasError).toBe(false);
      expect(mockErrorBoundary.state.error).toBe(null);
    });
  });

  describe('Critical Demo Scenarios', () => {
    test('handles procurement demo failure gracefully', () => {
      // Simulate the dreaded "demo effect" - everything breaks during procurement
      const demoErrors = [
        new Error('PDF malformed: corrupted during upload'),
        new Error('AI service rate limit exceeded'),
        new Error('Network timeout during analysis')
      ];

      const handledErrors = demoErrors.map(error => {
        if (error.message.includes('PDF')) {
          return errorHandler.handlePDFProcessingError(error);
        }
        if (error.message.includes('rate limit')) {
          return errorHandler.handleAIServiceError(error);
        }
        return errorHandler.handleFileUploadError(error);
      });

      // All errors should have user-friendly messages
      handledErrors.forEach(error => {
        expect(error.userMessage).toBeTruthy();
        expect(error.userMessage.length).toBeGreaterThan(10);
        expect(error.userMessage).not.toMatch(/undefined|null|error/i);
      });

      // At least one should be retryable
      const retryableErrors = handledErrors.filter(e => e.shouldRetry);
      expect(retryableErrors.length).toBeGreaterThan(0);
    });

    test('provides clear recovery instructions for procurement team', () => {
      const criticalErrors = [
        errorHandler.handlePDFProcessingError(new Error('PDF malformed')),
        errorHandler.handleAIServiceError(new Error('Service unavailable')),
        errorHandler.handleFileUploadError(new Error('File too large'))
      ];

      criticalErrors.forEach(error => {
        // User messages should provide clear next steps
        expect(error.userMessage).toMatch(/(try|upload|wait|contact|check)/i);
        
        // Should not expose technical details
        expect(error.userMessage).not.toMatch(/(api|service|internal|debug)/i);
        
        // Should be professional for procurement audience
        expect(error.userMessage).not.toMatch(/(oops|uh oh|broken|crashed)/i);
      });
    });
  });
}); 