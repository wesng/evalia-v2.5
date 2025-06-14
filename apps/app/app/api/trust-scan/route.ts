import { analyzeDocumentText, calculateTrustScore, type FinalReport, parsePDFWithFallback } from '@repo/ai';
import { storage } from '@repo/storage';
import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get('file') as File | null;

  if (!file) {
    return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
  }

  const reportId = randomUUID();

  try {
    // 1. Upload the original document for record-keeping
    const { url: documentUrl } = await storage.upload(file, `documents/${reportId}`);
    console.log('[Trust Scan] Original document uploaded to:', documentUrl);

    // 2. Parse the PDF using the centralized parser
    const pdfResult = await parsePDFWithFallback(documentUrl);
    console.log(`[Trust Scan] Document parsing complete. Source: ${pdfResult.source}, Pages: ${pdfResult.pages}`);

    // 3. Analyze the text with the AI engine
    const analysisReport = await analyzeDocumentText(pdfResult.text);
    console.log('[Trust Scan] Document analysis complete.');

    // 4. Calculate the Trust Score
    const trustScore = calculateTrustScore(analysisReport);
    console.log('[Trust Scan] Trust Score calculated:', trustScore);

    // 5. Combine into a final report object
    const finalReport: FinalReport = {
      ...analysisReport,
      trustScore,
    };

    // 6. Upload the final JSON report to storage
    const reportJson = JSON.stringify(finalReport, null, 2);
    const reportFile = new File([reportJson], 'report.json', { type: 'application/json' });
    const { url: reportUrl } = await storage.upload(reportFile, `reports/${reportId}`);
    console.log('[Trust Scan] Final report saved to:', reportUrl);

    // 7. Return the ID to the client for redirection
    return NextResponse.json({ reportId, documentUrl, reportUrl });
  } catch (error) {
    console.error('[Trust Scan] Processing failed:', error);
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
    return NextResponse.json({ error: `Processing failed: ${errorMessage}` }, { status: 500 });
  }
} 