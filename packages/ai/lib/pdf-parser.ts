import { writeFileSync, unlinkSync, readFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';

interface PDFParseResult {
  text: string;
  pages: number;
  source: 'extracted' | 'fallback';
  pageContents?: Array<{
    pageNumber: number;
    text: string;
  }>;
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
    
    // Import pdf2json with proper error handling
    // @ts-ignore - pdf2json has complex type definitions
    const PDFParser = await import('pdf2json').then(module => {
      // Handle different export formats
      // @ts-ignore - dynamic module resolution
      return module.default || module.PDFParser || module;
    });
    
    console.log('[PDF Parser] Creating PDF parser instance...');
    
    return new Promise<PDFParseResult>((resolve, reject) => {
      // Create parser instance with different possible constructors
      let pdfParser;
      try {
        // @ts-ignore - dynamic constructor handling
        if (typeof PDFParser === 'function') {
          // @ts-ignore - dynamic constructor
          pdfParser = new PDFParser();
        // @ts-ignore - accessing default property dynamically
        } else if (PDFParser.default && typeof PDFParser.default === 'function') {
          // @ts-ignore - dynamic constructor
          pdfParser = new PDFParser.default();
        } else {
          throw new Error('Unable to create PDFParser instance');
        }
      } catch (constructorError) {
        console.error('[PDF Parser] Constructor error:', constructorError);
        reject(new Error(`Failed to create PDF parser: ${constructorError}`));
        return;
      }
      
      console.log('[PDF Parser] Setting up event handlers...');
      
      // Success handler
      pdfParser.on('pdfParser_dataReady', (pdfData: any) => {
        try {
          console.log('[PDF Parser] PDF parsing successful, processing data...');
          
          if (!pdfData.Pages || !Array.isArray(pdfData.Pages)) {
            throw new Error('Invalid PDF data structure - no Pages array found');
          }
          
          console.log(`[PDF Parser] Found ${pdfData.Pages.length} pages`);
          
          const pageContents: Array<{ pageNumber: number; text: string }> = [];
          let fullText = '';
          
          // Extract text from each page
          pdfData.Pages.forEach((page: any, pageIndex: number) => {
            const pageNum = pageIndex + 1;
            let pageText = '';
            
            if (page.Texts && Array.isArray(page.Texts)) {
              pageText = page.Texts
                .map((textObj: any) => {
                  if (textObj.R && Array.isArray(textObj.R)) {
                    return textObj.R
                      .map((textRun: any) => decodeURIComponent(textRun.T || ''))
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
          reject(new Error(`Failed to process PDF data: ${processingError instanceof Error ? processingError.message : processingError}`));
        }
      });
      
      // Error handler
      pdfParser.on('pdfParser_dataError', (errData: any) => {
        console.error('[PDF Parser] Parse error:', errData);
        reject(new Error(`PDF parsing failed: ${errData.parserError || errData.toString()}`));
      });
      
      console.log('[PDF Parser] Starting PDF parsing...');
      
      // Parse the buffer
      try {
        pdfParser.parseBuffer(buffer);
      } catch (parseError) {
        console.error('[PDF Parser] parseBuffer failed:', parseError);
        reject(new Error(`Failed to start PDF parsing: ${parseError}`));
      }
    });
    
  } catch (error) {
    console.error('[PDF Parser] ❌ FAILED:', error);
    throw error;
  }
}

/**
 * PDF parser with fallback - shows real errors in development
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
    
    // In development, provide detailed error info - MAKE IT LONG AS REQUESTED
    if (process.env.NODE_ENV === 'development') {
      return {
        text: `DEVELOPMENT ERROR - PDF PARSING FAILED

FULL ERROR DETAILS:
${errorMessage}

DOCUMENT URL: 
${documentUrl}

DEBUGGING INFO:
This error indicates the PDF could not be parsed. The most common causes are:

1. SCANNED DOCUMENTS: The PDF contains only images/scans of text, not actual text data
2. PASSWORD PROTECTION: The PDF is encrypted or password-protected
3. CORRUPTED FILES: The PDF file is damaged or incomplete
4. COMPLEX FORMATTING: The PDF uses unusual encoding or complex layouts
5. LIBRARY IMPORT ISSUES: PDF parsing library failed to load correctly
6. BUFFER PROCESSING: Issues with PDF buffer parsing
7. MEMORY ISSUES: PDF too large for available memory
8. NETWORK ISSUES: Download failed or was incomplete

TECHNICAL DETAILS:
- This implementation uses pdf2json (pure JavaScript)
- No system dependencies required
- Should work on all platforms (macOS, Linux, Windows)
- Handles various PDF formats and encodings

TROUBLESHOOTING STEPS:
- Try uploading a different PDF with selectable text
- Ensure the PDF is not password-protected
- Try a smaller, simpler PDF file
- Check if text can be selected/copied in a PDF viewer
- Verify the PDF is not a scanned document

SYSTEM INFO:
- Node.js Environment: ${process.env.NODE_ENV}
- Platform: ${process.platform}
- Node Version: ${process.version}
- Working Directory: ${process.cwd()}

If this error persists with multiple PDFs that should contain text, there may be an issue with the PDF parsing library or the specific PDF format.`,
        pages: 1,
        source: 'fallback'
      };
    }
    
    // In production, throw the real error
    throw error;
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