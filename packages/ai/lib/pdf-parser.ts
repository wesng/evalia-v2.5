import { writeFileSync, unlinkSync, readFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';

// Custom TypeScript definitions for pdf2json library
interface PDFTextRun {
  T: string;
  S?: number;
  TS?: [number, number, number, number];
}

interface PDFText {
  x: number;
  y: number;
  w: number;
  sw?: number;
  A?: string;
  R: PDFTextRun[];
}

interface PDFPage {
  Width: number;
  Height: number;
  HLines?: any[];
  VLines?: any[];
  Fills?: any[];
  Texts: PDFText[];
  Fields?: any[];
  Boxsets?: any[];
}

interface PDFData {
  Pages: PDFPage[];
  Height?: number;
  Width?: number;
  Meta?: Record<string, any>;
}

interface PDFParserConstructor {
  new(): PDFParserInstance;
}

interface PDFParserInstance {
  on(event: 'pdfParser_dataReady', callback: (data: PDFData) => void): void;
  on(event: 'pdfParser_dataError', callback: (error: any) => void): void;
  parseBuffer(buffer: Buffer): void;
}

interface PDFParserModule {
  default?: PDFParserConstructor;
  PDFParser?: PDFParserConstructor;
  [key: string]: any;
}

interface PDFParseResult {
  text: string;
  pages: number;
  source: 'extracted' | 'fallback';
  pageContents?: Array<{
    pageNumber: number;
    text: string;
  }>;
}

// Error sanitization utility
function sanitizeErrorForProduction(error: unknown, documentUrl: string): string {
  const errorMessage = error instanceof Error ? error.message : String(error);
  
  if (process.env.NODE_ENV === 'production') {
    // Sanitized error message for production - no system info disclosure
    return `PDF parsing failed. The document may be scanned, password-protected, or corrupted. Please try a different document with selectable text.`;
  }
  
  // Development mode with limited debugging info (no sensitive system details)
  return `DEVELOPMENT ERROR - PDF PARSING FAILED

Error: ${errorMessage}

Common causes:
- Scanned documents (images instead of text)
- Password-protected or encrypted PDFs
- Corrupted or incomplete files
- Complex formatting or unusual encoding

Try uploading a PDF with selectable text content.`;
}

// Type guard for PDF parser module
function isPDFParserConstructor(obj: any): obj is PDFParserConstructor {
  return typeof obj === 'function';
}

// Safe dynamic import with proper typing
async function importPDFParser(): Promise<PDFParserConstructor> {
  try {
    const module = await import('pdf2json') as PDFParserModule;
    
    // Handle different export patterns with type safety
    if (isPDFParserConstructor(module.default)) {
      return module.default;
    }
    
    if (isPDFParserConstructor(module.PDFParser)) {
      return module.PDFParser;
    }
    
    if (isPDFParserConstructor(module)) {
      return module as PDFParserConstructor;
    }
    
    throw new Error('pdf2json module does not export a valid constructor');
  } catch (importError) {
    throw new Error(`Failed to import pdf2json library: ${importError instanceof Error ? importError.message : 'Unknown import error'}`);
  }
}

/**
 * Extract text from PDF using pdf2json - pure JavaScript, no system dependencies
 */
export async function parsePDFFromUrl(documentUrl: string): Promise<PDFParseResult> {
  try {
    console.log('[PDF Parser] Downloading PDF from:', documentUrl);
    
    // Download the PDF
    const response = await fetch(documentUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch PDF: ${response.statusText}`);
    }
    
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    console.log(`[PDF Parser] Downloaded ${buffer.length} bytes`);
    
    console.log('[PDF Parser] Importing pdf2json library...');
    
    // Import pdf2json with proper typing
    const PDFParserConstructor = await importPDFParser();
    
    console.log('[PDF Parser] Creating PDF parser instance...');
    
    return new Promise<PDFParseResult>((resolve, reject) => {
      // Create parser instance with proper typing
      let pdfParser: PDFParserInstance;
      try {
        pdfParser = new PDFParserConstructor();
      } catch (constructorError) {
        console.error('[PDF Parser] Constructor error:', constructorError);
        reject(new Error(`Failed to create PDF parser: ${constructorError instanceof Error ? constructorError.message : 'Unknown constructor error'}`));
        return;
      }
      
      console.log('[PDF Parser] Setting up event handlers...');
      
      // Success handler with proper typing
      pdfParser.on('pdfParser_dataReady', (pdfData: PDFData) => {
        try {
          console.log('[PDF Parser] PDF parsing successful, processing data...');
          
          if (!pdfData.Pages || !Array.isArray(pdfData.Pages)) {
            throw new Error('Invalid PDF data structure - no Pages array found');
          }
          
          console.log(`[PDF Parser] Found ${pdfData.Pages.length} pages`);
          
          const pageContents: Array<{ pageNumber: number; text: string }> = [];
          let fullText = '';
          
          // Extract text from each page with proper typing
          pdfData.Pages.forEach((page: PDFPage, pageIndex: number) => {
            const pageNum = pageIndex + 1;
            let pageText = '';
            
            if (page.Texts && Array.isArray(page.Texts)) {
              pageText = page.Texts
                .map((textObj: PDFText) => {
                  if (textObj.R && Array.isArray(textObj.R)) {
                    return textObj.R
                      .map((textRun: PDFTextRun) => decodeURIComponent(textRun.T || ''))
                      .join(' ');
                  }
                  return '';
                })
                .filter((text: string) => text.trim().length > 0)
                .join(' ')
                .trim();
            }
            
            console.log(`[PDF Parser] Page ${pageNum}: extracted ${pageText.length} characters`);
            
            if (pageText.length > 10) {
              pageContents.push({
                pageNumber: pageNum,
                text: pageText
              });
              fullText += pageText + '\n\n';
            }
          });
          
          console.log(`[PDF Parser] Total extracted text length: ${fullText.length}`);
          console.log(`[PDF Parser] First 500 chars: ${fullText.substring(0, 500)}`);
          
          if (!fullText.trim() || fullText.trim().length < 50) {
            throw new Error(`PDF parsing extracted insufficient text (${fullText.length} characters). This may be a scanned document or contain only images.`);
          }
          
          console.log('[PDF Parser] ✅ SUCCESS - Text extraction completed');
          
          resolve({
            text: fullText.trim(),
            pages: pdfData.Pages.length,
            source: 'extracted',
            pageContents: pageContents.length > 0 ? pageContents : undefined
          });
          
        } catch (processingError) {
          console.error('[PDF Parser] Data processing error:', processingError);
          reject(new Error(`Failed to process PDF data: ${processingError instanceof Error ? processingError.message : 'Unknown processing error'}`));
        }
      });
      
      // Error handler with proper typing
      pdfParser.on('pdfParser_dataError', (errData: any) => {
        console.error('[PDF Parser] Parse error:', errData);
        const errorMessage = errData?.parserError || errData?.toString() || 'Unknown parsing error';
        reject(new Error(`PDF parsing failed: ${errorMessage}`));
      });
      
      console.log('[PDF Parser] Starting PDF parsing...');
      
      // Parse the buffer
      try {
        pdfParser.parseBuffer(buffer);
      } catch (parseError) {
        console.error('[PDF Parser] parseBuffer failed:', parseError);
        reject(new Error(`Failed to start PDF parsing: ${parseError instanceof Error ? parseError.message : 'Unknown parse error'}`));
      }
    });
    
  } catch (error) {
    console.error('[PDF Parser] ❌ FAILED:', error);
    throw error;
  }
}

/**
 * PDF parser with fallback - sanitized error messages for security
 */
export async function parsePDFWithFallback(documentUrl: string): Promise<PDFParseResult> {
  try {
    // Verify document exists
    const response = await fetch(documentUrl, { method: 'HEAD' });
    if (!response.ok) {
      throw new Error(`Document not accessible: ${response.statusText}`);
    }
    
    // Try real PDF parsing
    return await parsePDFFromUrl(documentUrl);
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[PDF Parser] Real parsing failed:', errorMessage);
    
    // Return sanitized error message
    const sanitizedError = sanitizeErrorForProduction(error, documentUrl);
    
    return {
      text: sanitizedError,
      pages: 1,
      source: 'fallback'
    };
  }
}

/**
 * Validates that a PDF parse result contains meaningful content
 */
export function validatePDFContent(result: PDFParseResult): boolean {
  // Always accept real extracted content if it has any reasonable amount of text
  if (result.source === 'extracted' && result.text.trim().length >= 10) {
    return true;
  }
  
  // Reject fallback content
  return false;
} 