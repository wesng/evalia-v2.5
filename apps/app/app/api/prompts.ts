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
 * Citation instructions for structured output
 */
const CITATION_INSTRUCTIONS = `CITATION REQUIREMENTS:
For any factual claims you make about the document content, you MUST provide citations in this exact JSON format at the end of your response:

CITATIONS:
{
  "citations": [
    {
      "id": "1",
      "claim": "The exact claim you made in your response",
      "pageNumber": 3,
      "textSnippet": "The relevant text excerpt from the document that supports this claim",
      "confidence": "high"
    }
  ]
}

Rules for citations:
- Use "high" confidence for direct quotes, "medium" for paraphrased content, "low" for inferred meaning
- Page numbers must be accurate based on the document structure provided
- Text snippets should be 1-3 sentences that directly support your claim
- Each significant factual statement should have a corresponding citation
- If you cannot find a specific page reference, do not include that citation`;

/**
 * Creates document information section for prompts
 */
const createDocumentInfoSection = (
  fileName: string,
  pages: number,
  characters: number
) =>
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

${DOCUMENT_ANALYSIS_INSTRUCTIONS}

${CITATION_INSTRUCTIONS}${
  userQuery
    ? `

The user is asking: "${userQuery}"`
    : ''
}`;
};

/**
 * Document-enhanced chat prompt for conversational document interaction with citation support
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

${DOCUMENT_ANALYSIS_INSTRUCTIONS}

${CITATION_INSTRUCTIONS}`;
};

/**
 * TypeScript interfaces for citation extraction
 */
export interface CitationMetadata {
  id: string;
  claim: string;
  pageNumber: number;
  textSnippet: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface CitationResponse {
  content: string;
  citations: CitationMetadata[];
}

/**
 * AI model configuration for consistent responses
 */
export const aiModelConfig = {
  /** Standard model for document analysis */
  model: 'gpt-4o',

  /** Lower temperature for consistent, factual responses */
  temperature: 0.1,

  /** Token limits by use case */
  maxTokens: {
    general: 2000,
    documentAnalysis: 3000,
  },
} as const;
