import { analyzeDocumentText, calculateTrustScore, type FinalReport, parsePDFWithFallback, validatePDFContent } from '@repo/ai';
import { storage } from '@repo/storage';
import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get('file') as File | null;

  if (!file) {
    return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
  }

  if (!file.type.includes('pdf')) {
    return NextResponse.json({ error: 'Only PDF files are supported.' }, { status: 400 });
  }

  const reportId = randomUUID();

  try {
    console.log(`[Trust Scan] Starting analysis for file: ${file.name} (${file.size} bytes)`);
    
    // 1. Upload the original document for record-keeping
    const { url: documentUrl } = await storage.upload(file, `documents/${reportId}`);
    console.log('[Trust Scan] Original document uploaded to:', documentUrl);

    // 2. Parse the PDF using the enhanced parser
    const pdfResult = await parsePDFWithFallback(documentUrl);
    console.log(`[Trust Scan] Document parsing complete. Source: ${pdfResult.source}, Pages: ${pdfResult.pages}, Characters: ${pdfResult.text.length}`);

    // 3. Show exactly what was extracted (temporary debugging)
    console.log(`[Trust Scan] Extracted text preview (first 500 chars): ${pdfResult.text.substring(0, 500)}`);

    // 4. Check if we got fallback content and expose the real issue
    if (pdfResult.source === 'fallback') {
      console.error('[Trust Scan] PDF parsing failed, got fallback content');
      return NextResponse.json({ 
        error: `PDF parsing failed: ${pdfResult.text}` 
      }, { status: 400 });
    }

    // 5. Skip validation temporarily to test AI analysis
    console.log('[Trust Scan] PDF parsing successful, proceeding with AI analysis...');

    // 6. Analyze the text with the AI engine, including page contents for references
    const analysisReport = await analyzeDocumentText(pdfResult.text, pdfResult.pageContents);
    console.log('[Trust Scan] Document analysis complete.');
    console.log(`[Trust Scan] Analysis results: ${analysisReport.overallRisk} risk, ${analysisReport.flaggedClauses.length} flagged clauses`);

    // 7. Calculate the Trust Score
    const trustScore = calculateTrustScore(analysisReport);
    console.log('[Trust Scan] Trust Score calculated: ' + trustScore);

    // 8. Combine into a final report object
    const finalReport: FinalReport = {
      ...analysisReport,
      trustScore,
    };

    // 9. Upload the final JSON report to storage
    const reportJson = JSON.stringify(finalReport, null, 2);
    const reportFile = new File([reportJson], 'report.json', { type: 'application/json' });
    const { url: reportUrl } = await storage.upload(reportFile, `reports/${reportId}`);
    console.log('[Trust Scan] Final report saved to:', reportUrl);

    // 10. Return the ID to the client for redirection
    return NextResponse.json({ 
      reportId, 
      documentUrl, 
      reportUrl,
      summary: {
        pages: pdfResult.pages,
        charactersAnalyzed: analysisReport.documentMetadata.charactersAnalyzed,
        flaggedClauses: analysisReport.flaggedClauses.length,
        overallRisk: analysisReport.overallRisk,
        trustScore
      }
    });
    
  } catch (error) {
    console.error('[Trust Scan] Processing failed:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
    
    // Provide more specific error messages
    if (errorMessage.includes('PDF parsing failed')) {
      return NextResponse.json({ 
        error: 'Failed to extract text from PDF. The document may be corrupted, password-protected, or contain only scanned images.' 
      }, { status: 400 });
    }
    
    if (errorMessage.includes('AI analysis failed')) {
      return NextResponse.json({ 
        error: 'AI analysis service is currently unavailable. Please try again later.' 
      }, { status: 503 });
    }
    
    return NextResponse.json({ 
      error: `Processing failed: ${errorMessage}` 
    }, { status: 500 });
  }
} 