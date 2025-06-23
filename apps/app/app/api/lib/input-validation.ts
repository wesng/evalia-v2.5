/**
 * Input Validation & Sanitization Utilities
 * Prevents security vulnerabilities through malicious file uploads and inputs
 */

import { z } from 'zod';
import type { AuthContext } from './auth-utils';

// Constants for security limits
export const SECURITY_LIMITS = {
  // File upload limits
  MAX_FILE_SIZE: 25 * 1024 * 1024, // 25MB
  MAX_FILE_SIZE_DISPLAY: '25MB',
  
  // Filename limits
  MAX_FILENAME_LENGTH: 255,
  MAX_SANITIZED_FILENAME_LENGTH: 200,
  
  // Text content limits
  MAX_TEXT_LENGTH: 100000, // 100KB of text
  MAX_QUERY_LENGTH: 2000,
  
  // Rate limiting
  MAX_UPLOADS_PER_HOUR: 20,
} as const;

// Allowed file types for security
export const ALLOWED_FILE_TYPES = {
  PDF: 'application/pdf',
  PDF_ALT: 'application/x-pdf',
} as const;

// Dangerous filename patterns that could indicate path traversal or other attacks
const DANGEROUS_FILENAME_PATTERNS = [
  /\.\./,           // Parent directory traversal
  /[\/\\]/,         // Path separators
  /^\.+$/,          // Hidden files (all dots)
  /[\x00-\x1f]/,    // Control characters
  /[<>:"|?*]/,      // Windows reserved characters
  /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i, // Windows reserved names
  /\.(exe|bat|cmd|scr|com|pif|vbs|js|jar|app|deb|dmg|pkg)$/i, // Executable extensions
] as const;

// Suspicious content patterns
const SUSPICIOUS_CONTENT_PATTERNS = [
  /<script[^>]*>/i,     // Script tags
  /javascript:/i,       // JavaScript protocol
  /data:.*base64/i,     // Base64 data URIs
  /<%.*%>/,             // Server-side includes
  /\$\{.*\}/,           // Template injection
] as const;

export interface ValidationResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  securityRisk?: 'low' | 'medium' | 'high';
}

export interface FileValidationOptions {
  allowedTypes?: string[];
  maxSize?: number;
  requireExtension?: boolean;
}

/**
 * Sanitize filename to prevent path traversal and other attacks
 */
export function sanitizeFilename(filename: string): string {
  if (!filename) {
    throw new Error('Filename cannot be empty');
  }

  // Remove path components and normalize
  let sanitized = filename.replace(/.*[\/\\]/, '');
  
  // Remove dangerous characters
  sanitized = sanitized.replace(/[^\w\s\-_.()[\]]/g, '');
  
  // Normalize whitespace
  sanitized = sanitized.replace(/\s+/g, ' ').trim();
  
  // Ensure reasonable length
  if (sanitized.length > SECURITY_LIMITS.MAX_SANITIZED_FILENAME_LENGTH) {
    const ext = sanitized.split('.').pop() || '';
    const nameWithoutExt = sanitized.slice(0, -(ext.length + 1));
    const maxNameLength = SECURITY_LIMITS.MAX_SANITIZED_FILENAME_LENGTH - ext.length - 1;
    sanitized = nameWithoutExt.slice(0, maxNameLength) + '.' + ext;
  }
  
  // Ensure it's not empty after sanitization
  if (!sanitized || sanitized === '.') {
    sanitized = 'uploaded_file.pdf';
  }
  
  return sanitized;
}

/**
 * Validate filename for security risks
 */
export function validateFilename(filename: string): ValidationResult<string> {
  try {
    // Check length
    if (filename.length > SECURITY_LIMITS.MAX_FILENAME_LENGTH) {
      return {
        success: false,
        error: `Filename too long (max ${SECURITY_LIMITS.MAX_FILENAME_LENGTH} characters)`,
        securityRisk: 'medium',
      };
    }

    // Check for dangerous patterns
    for (const pattern of DANGEROUS_FILENAME_PATTERNS) {
      if (pattern.test(filename)) {
        return {
          success: false,
          error: 'Filename contains potentially dangerous characters or patterns',
          securityRisk: 'high',
        };
      }
    }

    // Sanitize and return
    const sanitized = sanitizeFilename(filename);
    
    return {
      success: true,
      data: sanitized,
      securityRisk: 'low',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Filename validation failed',
      securityRisk: 'medium',
    };
  }
}

/**
 * Validate file upload for security and policy compliance
 */
export function validateFile(file: File, options: FileValidationOptions = {}): ValidationResult<File> {
  const {
    allowedTypes = [ALLOWED_FILE_TYPES.PDF, ALLOWED_FILE_TYPES.PDF_ALT],
    maxSize = SECURITY_LIMITS.MAX_FILE_SIZE,
    requireExtension = true,
  } = options;

  // Check file size
  if (file.size > maxSize) {
    return {
      success: false,
      error: `File too large (max ${Math.round(maxSize / 1024 / 1024)}MB)`,
      securityRisk: 'medium',
    };
  }

  // Check file type
  if (!allowedTypes.includes(file.type)) {
    return {
      success: false,
      error: `File type not allowed. Allowed types: ${allowedTypes.join(', ')}`,
      securityRisk: 'high',
    };
  }

  // Validate filename
  const filenameResult = validateFilename(file.name);
  if (!filenameResult.success) {
    return {
      success: false,
      error: `Invalid filename: ${filenameResult.error}`,
      securityRisk: filenameResult.securityRisk,
    };
  }

  // Check file extension if required
  if (requireExtension) {
    const hasValidExtension = file.name.toLowerCase().endsWith('.pdf');
    if (!hasValidExtension) {
      return {
        success: false,
        error: 'File must have a valid PDF extension',
        securityRisk: 'medium',
      };
    }
  }

  return {
    success: true,
    data: file,
    securityRisk: 'low',
  };
}

/**
 * Validate and sanitize text content
 */
export function validateTextContent(content: string, maxLength: number = SECURITY_LIMITS.MAX_TEXT_LENGTH): ValidationResult<string> {
  // Check length
  if (content.length > maxLength) {
    return {
      success: false,
      error: `Content too long (max ${maxLength} characters)`,
      securityRisk: 'low',
    };
  }

  // Check for suspicious patterns
  for (const pattern of SUSPICIOUS_CONTENT_PATTERNS) {
    if (pattern.test(content)) {
      return {
        success: false,
        error: 'Content contains potentially dangerous patterns',
        securityRisk: 'high',
      };
    }
  }

  // Basic sanitization - remove control characters but preserve legitimate content
  const sanitized = content.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  return {
    success: true,
    data: sanitized,
    securityRisk: 'low',
  };
}

/**
 * Log security validation events for audit trail
 */
export function logSecurityValidation(
  validationType: 'file_upload' | 'text_content' | 'filename',
  result: ValidationResult,
  authContext: AuthContext,
  additionalData: Record<string, any> = {}
): void {
  const logLevel = result.securityRisk === 'high' ? 'warn' : 'log';
  
  console[logLevel]('[INPUT_VALIDATION]', {
    type: validationType,
    success: result.success,
    securityRisk: result.securityRisk,
    error: result.error,
    correlationId: authContext.correlationId,
    userId: authContext.user.id,
    organizationId: authContext.orgId,
    timestamp: new Date().toISOString(),
    ...additionalData,
  });
}

/**
 * Zod schema for validating file uploads in API routes
 */
export const FileUploadSchema = z.object({
  file: z.instanceof(File),
  query: z.string().max(SECURITY_LIMITS.MAX_QUERY_LENGTH).optional(),
  documentId: z.string().uuid().optional(),
});

/**
 * Zod schema for validating text queries
 */
export const TextQuerySchema = z.object({
  query: z.string().min(1).max(SECURITY_LIMITS.MAX_QUERY_LENGTH),
  context: z.string().max(SECURITY_LIMITS.MAX_TEXT_LENGTH).optional(),
});

/**
 * Create a storage path that's safe and organization-scoped
 */
export function createSecureStoragePath(
  authContext: AuthContext,
  type: 'documents' | 'cache' | 'reports',
  filename: string
): string {
  const sanitizedFilename = sanitizeFilename(filename);
  const timestamp = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const uniqueId = authContext.correlationId.slice(0, 8); // Use correlation ID for uniqueness
  
  return `${type}/${authContext.orgId}/${timestamp}/${uniqueId}-${sanitizedFilename}`;
} 