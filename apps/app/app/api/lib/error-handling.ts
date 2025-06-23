/**
 * Standardized Error Handling Utilities
 * Provides consistent error response formats and logging across all APIs
 */

import { NextResponse } from 'next/server';
import type { AuthContext } from './auth-utils';

// Standard error types for consistent categorization
export enum ErrorType {
  VALIDATION_ERROR = 'validation_error',
  AUTHENTICATION_ERROR = 'authentication_error',
  AUTHORIZATION_ERROR = 'authorization_error',
  NOT_FOUND_ERROR = 'not_found_error',
  RATE_LIMIT_ERROR = 'rate_limit_error',
  FILE_PROCESSING_ERROR = 'file_processing_error',
  AI_SERVICE_ERROR = 'ai_service_error',
  DATABASE_ERROR = 'database_error',
  STORAGE_ERROR = 'storage_error',
  INTERNAL_ERROR = 'internal_error',
}

// Standard HTTP status codes mapping
export const ERROR_STATUS_CODES = {
  [ErrorType.VALIDATION_ERROR]: 400,
  [ErrorType.AUTHENTICATION_ERROR]: 401,
  [ErrorType.AUTHORIZATION_ERROR]: 403,
  [ErrorType.NOT_FOUND_ERROR]: 404,
  [ErrorType.RATE_LIMIT_ERROR]: 429,
  [ErrorType.FILE_PROCESSING_ERROR]: 422,
  [ErrorType.AI_SERVICE_ERROR]: 503,
  [ErrorType.DATABASE_ERROR]: 500,
  [ErrorType.STORAGE_ERROR]: 500,
  [ErrorType.INTERNAL_ERROR]: 500,
} as const;

// User-friendly error messages
export const ERROR_MESSAGES = {
  [ErrorType.VALIDATION_ERROR]: 'The provided data is invalid or incomplete.',
  [ErrorType.AUTHENTICATION_ERROR]: 'Authentication is required to access this resource.',
  [ErrorType.AUTHORIZATION_ERROR]: 'You do not have permission to access this resource.',
  [ErrorType.NOT_FOUND_ERROR]: 'The requested resource was not found.',
  [ErrorType.RATE_LIMIT_ERROR]: 'Too many requests. Please wait before trying again.',
  [ErrorType.FILE_PROCESSING_ERROR]: 'Unable to process the uploaded file.',
  [ErrorType.AI_SERVICE_ERROR]: 'AI analysis service is temporarily unavailable.',
  [ErrorType.DATABASE_ERROR]: 'A database error occurred while processing your request.',
  [ErrorType.STORAGE_ERROR]: 'A storage error occurred while processing your request.',
  [ErrorType.INTERNAL_ERROR]: 'An unexpected error occurred.',
} as const;

export interface ApiError {
  type: ErrorType;
  message: string;
  details?: string;
  field?: string;
  correlationId?: string;
  timestamp: string;
  code?: string;
}

export interface ApiErrorResponse {
  error: ApiError;
  success: false;
}

/**
 * Create a standardized error response
 */
export function createErrorResponse(
  type: ErrorType,
  message?: string,
  options: {
    details?: string;
    field?: string;
    correlationId?: string;
    code?: string;
    headers?: Record<string, string>;
  } = {}
): NextResponse {
  const statusCode = ERROR_STATUS_CODES[type];
  const defaultMessage = ERROR_MESSAGES[type];

  const error: ApiError = {
    type,
    message: message || defaultMessage,
    details: options.details,
    field: options.field,
    correlationId: options.correlationId,
    timestamp: new Date().toISOString(),
    code: options.code,
  };

  const responseBody: ApiErrorResponse = {
    error,
    success: false,
  };

  const response = NextResponse.json(responseBody, { status: statusCode });

  // Add standard headers
  response.headers.set('Content-Type', 'application/json');
  if (options.correlationId) {
    response.headers.set('X-Correlation-ID', options.correlationId);
  }

  // Add any additional headers
  if (options.headers) {
    Object.entries(options.headers).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
  }

  return response;
}

/**
 * Log errors with consistent format for monitoring and debugging
 */
export function logError(
  error: Error | unknown,
  context: {
    endpoint: string;
    correlationId?: string;
    userId?: string;
    organizationId?: string;
    additionalData?: Record<string, any>;
  }
): void {
  const errorMessage = error instanceof Error ? error.message : 'Unknown error';
  const errorStack = error instanceof Error ? error.stack : undefined;

  console.error('[API_ERROR]', {
    message: errorMessage,
    stack: errorStack,
    endpoint: context.endpoint,
    correlationId: context.correlationId,
    userId: context.userId,
    organizationId: context.organizationId,
    timestamp: new Date().toISOString(),
    ...context.additionalData,
  });
}

/**
 * Classify error types based on error content for automatic handling
 */
export function classifyError(error: Error | unknown): ErrorType {
  const message = error instanceof Error ? error.message.toLowerCase() : '';

  // Authentication/Authorization patterns
  if (message.includes('unauthorized') || message.includes('authentication')) {
    return ErrorType.AUTHENTICATION_ERROR;
  }
  if (message.includes('forbidden') || message.includes('permission')) {
    return ErrorType.AUTHORIZATION_ERROR;
  }

  // File processing patterns
  if (message.includes('pdf') || message.includes('file') || message.includes('upload')) {
    return ErrorType.FILE_PROCESSING_ERROR;
  }

  // AI service patterns
  if (message.includes('openai') || message.includes('ai analysis') || message.includes('model')) {
    return ErrorType.AI_SERVICE_ERROR;
  }

  // Database patterns
  if (message.includes('database') || message.includes('prisma') || message.includes('connection')) {
    return ErrorType.DATABASE_ERROR;
  }

  // Storage patterns
  if (message.includes('storage') || message.includes('s3') || message.includes('blob')) {
    return ErrorType.STORAGE_ERROR;
  }

  // Rate limiting patterns
  if (message.includes('rate limit') || message.includes('too many requests')) {
    return ErrorType.RATE_LIMIT_ERROR;
  }

  // Validation patterns
  if (message.includes('validation') || message.includes('invalid') || message.includes('required')) {
    return ErrorType.VALIDATION_ERROR;
  }

  // Default to internal error
  return ErrorType.INTERNAL_ERROR;
}

/**
 * Create error response with automatic classification and logging
 */
export function handleError(
  error: Error | unknown,
  authContext?: AuthContext,
  endpoint?: string,
  overrides: {
    type?: ErrorType;
    message?: string;
    details?: string;
  } = {}
): NextResponse {
  const errorType = overrides.type || classifyError(error);
  const errorMessage = overrides.message || (error instanceof Error ? error.message : 'An unexpected error occurred');

  // Log the error
  if (authContext && endpoint) {
    logError(error, {
      endpoint,
      correlationId: authContext.correlationId,
      userId: authContext.user.id,
      organizationId: authContext.orgId,
    });
  }

  // Create and return error response
  return createErrorResponse(errorType, errorMessage, {
    details: overrides.details,
    correlationId: authContext?.correlationId,
    headers: authContext ? {
      'X-Request-ID': authContext.requestId,
    } : undefined,
  });
}

/**
 * Validation error helpers for common scenarios
 */
export const ValidationErrors = {
  missingFile: (correlationId?: string) =>
    createErrorResponse(ErrorType.VALIDATION_ERROR, 'File is required', {
      correlationId,
      field: 'file',
    }),

  invalidFileType: (allowedTypes: string[], correlationId?: string) =>
    createErrorResponse(ErrorType.VALIDATION_ERROR, `Invalid file type. Allowed: ${allowedTypes.join(', ')}`, {
      correlationId,
      field: 'file',
    }),

  fileTooLarge: (maxSize: string, correlationId?: string) =>
    createErrorResponse(ErrorType.VALIDATION_ERROR, `File too large. Maximum size: ${maxSize}`, {
      correlationId,
      field: 'file',
    }),

  missingQuery: (correlationId?: string) =>
    createErrorResponse(ErrorType.VALIDATION_ERROR, 'Query is required', {
      correlationId,
      field: 'query',
    }),

  queryTooLong: (maxLength: number, correlationId?: string) =>
    createErrorResponse(ErrorType.VALIDATION_ERROR, `Query too long. Maximum length: ${maxLength} characters`, {
      correlationId,
      field: 'query',
    }),
} as const;

/**
 * Create success response with consistent format
 */
export interface ApiSuccessResponse<T = any> {
  data: T;
  success: true;
  correlationId?: string;
  timestamp: string;
}

export function createSuccessResponse<T>(
  data: T,
  options: {
    correlationId?: string;
    headers?: Record<string, string>;
  } = {}
): NextResponse {
  const responseBody: ApiSuccessResponse<T> = {
    data,
    success: true,
    correlationId: options.correlationId,
    timestamp: new Date().toISOString(),
  };

  const response = NextResponse.json(responseBody);

  // Add standard headers
  if (options.correlationId) {
    response.headers.set('X-Correlation-ID', options.correlationId);
  }

  // Add any additional headers
  if (options.headers) {
    Object.entries(options.headers).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
  }

  return response;
} 