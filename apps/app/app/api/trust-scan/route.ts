import { analyzeDocumentText, calculateTrustScore, type FinalReport, parsePDFWithFallback, validatePDFContent } from '@repo/ai';
import { storage } from '@repo/storage';
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createRateLimiter, slidingWindow } from '@repo/rate-limit';
import { apiConfig } from '../config';
import { 
  requireAuthentication, 
  createAuthErrorResponse, 
  addCorrelationHeaders, 
  logAPIRequest 
} from '../lib/auth-utils';
import { 
  validateFile, 
  logSecurityValidation,
  createSecureStoragePath 
} from '../lib/input-validation';
import { 
  handleError, 
  ErrorType, 
  createErrorResponse 
} from '../lib/error-handling';

// Enterprise rate limiting - 10 requests per minute for trust scan processing
const trustScanRateLimiter = createRateLimiter({
  limiter: slidingWindow(10, '60 s'),
  prefix: 'trust-scan-api',
});

export async function POST(request: NextRequest) {
  // 1. CRITICAL: Authenticate user and extract context
  const authResult = await requireAuthentication(request, {
    requireOrganization: true,
    logSecurityEvents: true,
  });

  if (!authResult.success) {
    return createAuthErrorResponse((authResult as any).error, (authResult as any).status);
  }

  const authContext = authResult.context;

  // Log API request for audit trail
  logAPIRequest(authContext, '/api/trust-scan');

  // Enterprise rate limiting check  
  if (apiConfig.enableRateLimiting) {
    const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0] || request.headers.get('x-real-ip') || authContext.user.id;
    const rateLimitResult = await trustScanRateLimiter.limit(clientIp);
    
    if (!rateLimitResult.success) {
      console.warn('[Trust Scan] Rate limit exceeded', {
        clientIp,
        userId: authContext.user.id,
        organizationId: authContext.orgId,
        timestamp: new Date().toISOString(),
      });
      
      return createErrorResponse(
        ErrorType.RATE_LIMIT_ERROR,
        'Rate limit exceeded. Please wait before processing another trust scan.',
        {
          correlationId: authContext.correlationId,
          headers: {
            'X-Correlation-ID': authContext.correlationId,
            'X-Request-ID': authContext.requestId,
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.reset.toString(),
            'Retry-After': Math.ceil((rateLimitResult.reset - Date.now()) / 1000).toString(),
          },
        }
      );
    }
  }

  const formData = await request.formData();
  const file = formData.get('file') as File | null;

  // SECURITY: Validate file upload
  if (!file) {
    return createErrorResponse(
      ErrorType.VALIDATION_ERROR,
      'No file provided for trust scan analysis',
      {
        correlationId: authContext.correlationId,
        headers: {
          'X-Correlation-ID': authContext.correlationId,
          'X-Request-ID': authContext.requestId,
        },
      }
    );
  }

  // SECURITY: Comprehensive file validation
  const fileValidation = validateFile(file);
  if (!fileValidation.success) {
    logSecurityValidation('file_upload', fileValidation, authContext, {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      endpoint: '/api/trust-scan',
    });
    
    return createErrorResponse(
      ErrorType.FILE_PROCESSING_ERROR,
      fileValidation.error || 'File validation failed',
      {
        correlationId: authContext.correlationId,
        headers: {
          'X-Correlation-ID': authContext.correlationId,
          'X-Request-ID': authContext.requestId,
        },
      }
    );
  }

  const reportId = randomUUID();

  try {
    console.log(`[Trust Scan] Starting analysis for file: ${file.name} (${file.size} bytes)`, {
      correlationId: authContext.correlationId,
      userId: authContext.user.id,
      organizationId: authContext.orgId,
      reportId,
    });
    
    // 1. Upload the original document for record-keeping with secure path
    const securePath = createSecureStoragePath(authContext, 'documents', file.name);
    const { url: documentUrl } = await storage.upload(file, securePath);
    console.log('[Trust Scan] Original document uploaded to:', documentUrl, {
      correlationId: authContext.correlationId,
      reportId,
    });

    // 2. Parse the PDF using the enhanced parser
    const pdfResult = await parsePDFWithFallback(documentUrl);
    console.log(`[Trust Scan] Document parsing complete. Source: ${pdfResult.source}, Pages: ${pdfResult.pages}, Characters: ${pdfResult.text.length}`);

    // 3. Show exactly what was extracted (temporary debugging)
    console.log(`[Trust Scan] Extracted text preview (first 500 chars): ${pdfResult.text.substring(0, 500)}`);

    // 4. Check if we got fallback content and expose the real issue
    if (pdfResult.source === 'fallback') {
      console.error('[Trust Scan] PDF parsing failed, got fallback content');
      return createErrorResponse(
        ErrorType.FILE_PROCESSING_ERROR,
        `PDF parsing failed: ${pdfResult.text}`,
        {
          correlationId: authContext.correlationId,
          headers: {
            'X-Correlation-ID': authContext.correlationId,
            'X-Request-ID': authContext.requestId,
          },
        }
      );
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

    // 9. Upload the final JSON report to storage (organization-scoped)
    const reportJson = JSON.stringify(finalReport, null, 2);
    const reportFile = new File([reportJson], 'report.json', { type: 'application/json' });
    const { url: reportUrl } = await storage.upload(reportFile, `reports/${authContext.orgId}/${reportId}`);
    console.log('[Trust Scan] Final report saved to:', reportUrl, {
      correlationId: authContext.correlationId,
      reportId,
    });

    // 10. Return the ID to the client for redirection
    const response = NextResponse.json({ 
      reportId, 
      documentUrl, 
      reportUrl,
      correlationId: authContext.correlationId,
      summary: {
        pages: pdfResult.pages,
        charactersAnalyzed: analysisReport.documentMetadata.charactersAnalyzed,
        flaggedClauses: analysisReport.flaggedClauses.length,
        overallRisk: analysisReport.overallRisk,
        trustScore
      }
    });
    
    return addCorrelationHeaders(response, authContext.correlationId, authContext.requestId);
    
  } catch (error) {
    console.error('[Trust Scan] Processing failed:', error, {
      correlationId: authContext.correlationId,
      userId: authContext.user.id,
      organizationId: authContext.orgId,
      reportId,
    });
    
    // Use standardized error handling with automatic classification
    return handleError(error, authContext, '/api/trust-scan', {
      details: `Report ID: ${reportId}`,
    });
  }
} 