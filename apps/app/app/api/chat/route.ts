import { openai } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { storage } from '@repo/storage';
import { parsePDFWithFallback } from '@repo/ai';

export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const { messages, documentId, documentContext, documentUrl } = await req.json();

    console.log('[AI Chat] Processing chat request with', messages.length, 'messages');
    
    let systemPrompt = 'You are a helpful AI assistant.';
    
    // If document context is provided, enhance the system prompt
    if (documentId && documentContext && documentUrl) {
      console.log('[AI Chat] Using document context for:', documentContext.fileName);
      
      try {
        // Parse document content from the stored URL
        const pdfResult = await parsePDFWithFallback(documentUrl);
        
        systemPrompt = `You are an expert document analysis assistant. You have been provided with the full text of a document that the user has uploaded.

DOCUMENT INFORMATION:
- Filename: ${documentContext.fileName}
- Pages: ${documentContext.pages}
- Characters: ${documentContext.characters}

DOCUMENT CONTENT:
---
${pdfResult.text}
---

Key Instructions:
1. Answer questions specifically about this document
2. Quote relevant sections when making points and include approximate page references
3. Be precise and factual - don't make up information not in the document
4. If asked about something not in the document, clearly state that
5. Focus on helping with document analysis, compliance review, risk assessment, and content understanding
6. For risk analysis questions, consider factors like: data privacy, security certifications, liability limitations, compliance requirements, service level agreements, termination clauses, indemnification, and other business-critical terms
7. When analyzing risks, provide specific quotes from the document to support your findings`;
      } catch (error) {
        console.error('[AI Chat] Failed to load document context:', error);
        // Continue with regular chat if document loading fails
      }
    }

    const result = streamText({
      model: openai('gpt-4o-mini'),
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages
      ],
      temperature: 0.1, // Lower temperature for more consistent responses
      maxTokens: documentId ? 3000 : 2000, // More tokens for document analysis
    });

    return result.toDataStreamResponse();
  } catch (error) {
    console.error('[AI Chat] Request processing failed:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    
    return new Response(
      JSON.stringify({ error: `Chat processing failed: ${errorMessage}` }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
} 