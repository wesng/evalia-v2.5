/**
 * Migration Test Helpers
 *
 * TODO: Complete implementation when legacy adapters are created
 * Currently disabled to allow main implementation testing
 */

// TODO: Create legacy adapters when needed
// import {
//   LegacyMessage,
//   LegacyDocumentContext
// } from '../hooks/use-legacy-chat-adapter';

/**
 * Migration test utilities - TEMPORARILY DISABLED
 *
 * These will be implemented when legacy adapters are created
 * for Phase 4 migration testing
 */

export const migrationTestHelpers = {
  // TODO: Implement when legacy adapters exist
  disabled: true,
  message: 'Migration test helpers will be implemented with legacy adapters',
};

// TODO: Uncomment and implement when legacy adapters are ready
/*
export function createLegacyMessage(content: string): LegacyMessage {
  return {
    id: `legacy-${Date.now()}`,
    role: 'user',
    content,
    timestamp: new Date(),
  };
}

export function createLegacyDocumentContext(): LegacyDocumentContext {
  return {
    fileName: 'test-document.pdf',
    pages: 10,
    characters: 5000,
    documentId: 'doc-123',
    documentUrl: 'https://example.com/test.pdf',
  };
}
*/

/**
 * Creates test messages in legacy format
 */
export function createLegacyTestMessage(
  id: string,
  role: 'user' | 'assistant' | 'system',
  content: string
): LegacyMessage {
  return {
    id,
    role,
    content,
    parts: [{ type: 'text', text: content }],
  };
}

/**
 * Creates test document context in legacy format
 */
export function createLegacyTestDocument(
  fileName = 'test-document.pdf',
  pages = 10,
  characters = 5000
): LegacyDocumentContext {
  return {
    fileName,
    pages,
    characters,
    documentId: `doc-${Date.now()}`,
    documentUrl: `https://example.com/documents/${fileName}`,
  };
}

/**
 * API compatibility validation functions
 */
export interface ApiCompatibilityCheck {
  hasAllRequiredMethods: boolean;
  hasCorrectReturnTypes: boolean;
  missingMethods: string[];
  incorrectTypes: string[];
}

/**
 * Validates chat adapter API compatibility
 */
export function validateChatAdapterAPI(adapter: any): ApiCompatibilityCheck {
  const requiredMethods = [
    'messages',
    'input',
    'handleInputChange',
    'handleSubmit',
    'isLoading',
    'error',
    'setMessages',
  ];

  const typeChecks = {
    messages: (val: any) => Array.isArray(val),
    input: (val: any) => typeof val === 'string',
    handleInputChange: (val: any) => typeof val === 'function',
    handleSubmit: (val: any) => typeof val === 'function',
    isLoading: (val: any) => typeof val === 'boolean',
    error: (val: any) => val === null || val instanceof Error,
    setMessages: (val: any) => typeof val === 'function',
  };

  const missingMethods = requiredMethods.filter(
    (method) => !(method in adapter)
  );
  const incorrectTypes = requiredMethods.filter(
    (method) =>
      method in adapter &&
      !typeChecks[method as keyof typeof typeChecks](adapter[method])
  );

  return {
    hasAllRequiredMethods: missingMethods.length === 0,
    hasCorrectReturnTypes: incorrectTypes.length === 0,
    missingMethods,
    incorrectTypes,
  };
}

/**
 * Validates document processor adapter API compatibility
 */
export function validateDocumentProcessorAPI(
  adapter: any
): ApiCompatibilityCheck {
  const requiredMethods = [
    'documentContext',
    'isUploading',
    'isProcessing',
    'uploadError',
    'documentMessages',
    'processDocument',
    'removeDocument',
    'clearMessages',
  ];

  const typeChecks = {
    documentContext: (val: any) => val === null || typeof val === 'object',
    isUploading: (val: any) => typeof val === 'boolean',
    isProcessing: (val: any) => typeof val === 'boolean',
    uploadError: (val: any) => val === null || typeof val === 'string',
    documentMessages: (val: any) => Array.isArray(val),
    processDocument: (val: any) => typeof val === 'function',
    removeDocument: (val: any) => typeof val === 'function',
    clearMessages: (val: any) => typeof val === 'function',
  };

  const missingMethods = requiredMethods.filter(
    (method) => !(method in adapter)
  );
  const incorrectTypes = requiredMethods.filter(
    (method) =>
      method in adapter &&
      !typeChecks[method as keyof typeof typeChecks](adapter[method])
  );

  return {
    hasAllRequiredMethods: missingMethods.length === 0,
    hasCorrectReturnTypes: incorrectTypes.length === 0,
    missingMethods,
    incorrectTypes,
  };
}

/**
 * Validates message integration adapter API compatibility
 */
export function validateMessageIntegrationAPI(
  adapter: any
): ApiCompatibilityCheck {
  const requiredMethods = ['integrateMessages', 'clearDocumentMessages'];

  const typeChecks = {
    integrateMessages: (val: any) => typeof val === 'function',
    clearDocumentMessages: (val: any) => typeof val === 'function',
  };

  const missingMethods = requiredMethods.filter(
    (method) => !(method in adapter)
  );
  const incorrectTypes = requiredMethods.filter(
    (method) =>
      method in adapter &&
      !typeChecks[method as keyof typeof typeChecks](adapter[method])
  );

  return {
    hasAllRequiredMethods: missingMethods.length === 0,
    hasCorrectReturnTypes: incorrectTypes.length === 0,
    missingMethods,
    incorrectTypes,
  };
}

/**
 * Complete migration compatibility report
 */
export interface MigrationCompatibilityReport {
  chatAdapter: ApiCompatibilityCheck;
  documentProcessor: ApiCompatibilityCheck;
  messageIntegration: ApiCompatibilityCheck;
  overallCompatibility: boolean;
  compatibilityScore: number;
  summary: string;
}

export function generateCompatibilityReport(
  chatAdapter: any,
  documentProcessor: any,
  messageIntegration: any
): MigrationCompatibilityReport {
  const chatCheck = validateChatAdapterAPI(chatAdapter);
  const docCheck = validateDocumentProcessorAPI(documentProcessor);
  const integrationCheck = validateMessageIntegrationAPI(messageIntegration);

  const totalChecks = 3;
  const passedChecks = [chatCheck, docCheck, integrationCheck].filter(
    (check) => check.hasAllRequiredMethods && check.hasCorrectReturnTypes
  ).length;

  const compatibilityScore = (passedChecks / totalChecks) * 100;
  const overallCompatibility = compatibilityScore >= 95;

  const summary = overallCompatibility
    ? `✅ Migration compatibility achieved (${compatibilityScore}%)`
    : `❌ Migration compatibility issues found (${compatibilityScore}%)`;

  return {
    chatAdapter: chatCheck,
    documentProcessor: docCheck,
    messageIntegration: integrationCheck,
    overallCompatibility,
    compatibilityScore,
    summary,
  };
}

/**
 * Mocks for testing document upload operations
 */
export const createMockFile = (
  name = 'test.pdf',
  type = 'application/pdf',
  size: number = 1024 * 1024 // 1MB
): File => {
  const content = new ArrayBuffer(size);
  return new File([content], name, { type });
};

/**
 * Mock fetch responses for testing
 */
export const mockFetchResponses = {
  chatSuccess: {
    ok: true,
    status: 200,
    body: {
      getReader: () => ({
        read: () => Promise.resolve({ done: true, value: undefined }),
      }),
    },
  },

  documentUploadSuccess: {
    ok: true,
    status: 200,
    headers: {
      get: (header: string) => {
        const headers: Record<string, string> = {
          'X-Document-Id': 'test-doc-123',
          'X-Document-Pages': '10',
          'X-Document-Characters': '5000',
          'X-Document-Url': 'https://example.com/doc.pdf',
        };
        return headers[header] || null;
      },
    },
    json: () => Promise.resolve({ message: 'Document uploaded successfully' }),
  },

  error: {
    ok: false,
    status: 500,
    json: () => Promise.resolve({ error: 'Test error' }),
  },
};

/**
 * Phase 2 Migration Testing Checklist
 */
export const MIGRATION_CHECKLIST = {
  // Legacy API Compatibility
  legacyAPIs: [
    'useCustomChat interface maintained',
    'useDocumentProcessor interface maintained',
    'useMessageIntegration interface maintained',
    'Message types backward compatible',
    'DocumentContext types backward compatible',
  ],

  // New Architecture Integration
  integration: [
    'Legacy adapters delegate to new Phase 1 infrastructure',
    'Message store integration working',
    'Document context integration working',
    'Chat operations service integration working',
    'Error handling preserved from legacy',
  ],

  // Migration Safety
  safety: [
    'Components can be migrated one at a time',
    'No breaking changes during transition',
    'Performance not degraded in legacy mode',
    'Memory usage acceptable with both systems',
    'TypeScript compilation working',
  ],
} as const;
