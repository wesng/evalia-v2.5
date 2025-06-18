/**
 * Shared AI Prompt Templates for Consistent Responses
 * Eliminates duplication across chat and document-chat APIs
 */

/**
 * Base system prompt for general AI assistance
 */
export const baseSystemPrompt = 
  'You are a helpful AI assistant specializing in business document analysis and procurement support.';

/**
 * Core document analysis instructions shared across all document prompts
 */
const DOCUMENT_ANALYSIS_INSTRUCTIONS = `Key Instructions:
1. Answer questions specifically about this document
2. Quote relevant sections when making points and include approximate page references
3. Be precise and factual - don't make up information not in the document
4. If asked about something not in the document, clearly state that
5. Focus on helping with document analysis, compliance review, risk assessment, and content understanding
6. For risk analysis questions, consider factors like: data privacy, security certifications, liability limitations, compliance requirements, service level agreements, termination clauses, indemnification, and other business-critical terms
7. When analyzing risks, provide specific quotes from the document to support your findings`;

/**
 * Creates document information section for prompts
 */
const createDocumentInfoSection = (fileName: string, pages: number, characters: number) => 
  `DOCUMENT INFORMATION:
- Filename: ${fileName}
- Pages: ${pages}
- Characters: ${characters}`;

/**
 * Creates document content section for prompts
 */
const createDocumentContentSection = (documentText: string) => 
  `DOCUMENT CONTENT:
---
${documentText}
---`;

/**
 * Enhanced document analysis prompt with full document context and specific user query
 */
export const createDocumentAnalysisPrompt = (options: {
  fileName: string;
  pages: number;
  characters: number;
  documentText: string;
  userQuery?: string;
}) => {
  const { fileName, pages, characters, documentText, userQuery } = options;
  
  return `You are an expert document analysis assistant. You have been provided with the full text of a document that the user has uploaded.

${createDocumentInfoSection(fileName, pages, characters)}

${createDocumentContentSection(documentText)}

${DOCUMENT_ANALYSIS_INSTRUCTIONS}${userQuery ? `

The user is asking: "${userQuery}"` : ''}`;
};

/**
 * Document-enhanced chat prompt for conversational document interaction
 */
export const createDocumentChatPrompt = (options: {
  fileName: string;
  pages: number;
  characters: number;
  documentText: string;
}) => {
  const { fileName, pages, characters, documentText } = options;
  
  return `You are an expert document analysis assistant. You have been provided with the full text of a document that the user has uploaded.

${createDocumentInfoSection(fileName, pages, characters)}

${createDocumentContentSection(documentText)}

${DOCUMENT_ANALYSIS_INSTRUCTIONS}`;
};

/**
 * AI model configuration for consistent responses
 */
export const aiModelConfig = {
  /** Standard model for document analysis */
  model: 'gpt-4o-mini',
  
  /** Lower temperature for consistent, factual responses */
  temperature: 0.1,
  
  /** Token limits by use case */
  maxTokens: {
    general: 2000,
    documentAnalysis: 3000,
  },
} as const; 