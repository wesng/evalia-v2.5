import { openai } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { parsePDFWithFallback } from '@repo/ai';
import { storage } from '@repo/storage';
import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';

export const maxDuration = 60; // Extended timeout for PDF processing + AI

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const userQuery = formData.get('query') as string | '';
    const conversationHistory = formData.get('messages') as string | '[]';
    const documentId = formData.get('documentId') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
    }

    if (!file.type.includes('pdf')) {
      return NextResponse.json({ error: 'Only PDF files are supported.' }, { status: 400 });
    }

    console.log(`[Document Chat] Processing PDF: ${file.name}${userQuery ? ` with query: "${userQuery}"` : ' (upload only)'}`);

    // 1. Upload document for processing
    const newDocumentId = documentId || randomUUID();
    const { url: documentUrl } = await storage.upload(file, `chat-documents/${newDocumentId}`);
    console.log('[Document Chat] Document uploaded to:', documentUrl);

    // 2. Parse PDF using existing battle-tested parser
    const pdfResult = await parsePDFWithFallback(documentUrl);
    console.log(`[Document Chat] PDF parsed. Source: ${pdfResult.source}, Characters: ${pdfResult.text.length}`);

    // 3. Check for parsing failures
    if (pdfResult.source === 'fallback') {
      return NextResponse.json({ 
        error: `PDF parsing failed: ${pdfResult.text}` 
      }, { status: 400 });
    }

    // If no query provided, just return metadata (upload-only mode)
    if (!userQuery || !userQuery.trim()) {
      const response = new Response(JSON.stringify({
        success: true,
        message: 'Document uploaded successfully. You can now ask questions about it.'
      }), {
        headers: {
          'Content-Type': 'application/json',
          'X-Document-Id': newDocumentId,
          'X-Document-Pages': pdfResult.pages.toString(),
          'X-Document-Characters': pdfResult.text.length.toString(),
          'X-Document-Url': documentUrl,
        }
      });
      return response;
    }

    // 4. Prepare conversation context
    const previousMessages = JSON.parse(conversationHistory);
    
    // 5. Build enhanced prompt with document context
    const systemPrompt = `You are an expert document analysis assistant. You have been provided with the full text of a document that the user has uploaded.

DOCUMENT INFORMATION:
- Filename: ${file.name}
- Pages: ${pdfResult.pages}
- Characters: ${pdfResult.text.length}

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
7. When analyzing risks, provide specific quotes from the document to support your findings

The user is asking: "${userQuery}"`;

    // 6. Build message array for AI
    const messages = [
      { role: 'system', content: systemPrompt },
      ...previousMessages,
      { role: 'user', content: userQuery }
    ];

    console.log('[Document Chat] Sending to AI with', messages.length, 'messages');

    // 7. Stream response using AI SDK
    const result = streamText({
      model: openai('gpt-4o-mini'),
      messages,
      temperature: 0.1, // Lower temperature for document analysis
      maxTokens: 3000,
    });

    const response = result.toDataStreamResponse();
    
    // Add custom headers for document metadata
    response.headers.set('X-Document-Id', newDocumentId);
    response.headers.set('X-Document-Pages', pdfResult.pages.toString());
    response.headers.set('X-Document-Characters', pdfResult.text.length.toString());
    response.headers.set('X-Document-Url', documentUrl);
    
    return response;

  } catch (error) {
    console.error('[Document Chat] Processing failed:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    
    // Provide specific error messages following existing patterns
    if (errorMessage.includes('PDF parsing failed')) {
      return NextResponse.json({ 
        error: 'Failed to extract text from PDF. The document may be corrupted, password-protected, or contain only scanned images.' 
      }, { status: 400 });
    }
    
    if (errorMessage.includes('AI analysis failed') || errorMessage.includes('openai')) {
      return NextResponse.json({ 
        error: 'AI analysis service is currently unavailable. Please try again later.' 
      }, { status: 503 });
    }
    
    return NextResponse.json({ 
      error: `Document chat processing failed: ${errorMessage}` 
    }, { status: 500 });
  }
} 