/**
 * Citation Testing Script
 * Use this to test citation extraction manually during development
 */

import { extractCitationsFromResponse, validateCitations, createFallbackCitations } from '../../lib/citation-utils';

// Sample AI response with citations for testing
const sampleAIResponse = `Based on the contract, the payment terms are Net 30 days with a 2% early payment discount. The liability is limited to $1 million as specified in the agreement.

CITATIONS:
{
  "citations": [
    {
      "id": "1",
      "claim": "payment terms are Net 30 days with a 2% early payment discount",
      "pageNumber": 3,
      "textSnippet": "Payment shall be due within thirty (30) days of invoice date. Customer may deduct 2% if payment is made within 10 days.",
      "confidence": "high"
    },
    {
      "id": "2", 
      "claim": "liability is limited to $1 million",
      "pageNumber": 7,
      "textSnippet": "In no event shall either party's liability exceed One Million Dollars ($1,000,000).",
      "confidence": "high"
    }
  ]
}`;

// Sample document page contents for testing
const samplePageContents = [
  {
    pageNumber: 1,
    text: "CONTRACT AGREEMENT This agreement is entered into between ABC Company and XYZ Corporation on January 1, 2024."
  },
  {
    pageNumber: 2, 
    text: "SCOPE OF WORK The contractor shall provide software development services as outlined in Exhibit A."
  },
  {
    pageNumber: 3,
    text: "PAYMENT TERMS Payment shall be due within thirty (30) days of invoice date. Customer may deduct 2% if payment is made within 10 days of invoice receipt."
  },
  {
    pageNumber: 7,
    text: "LIABILITY AND INDEMNIFICATION In no event shall either party's liability exceed One Million Dollars ($1,000,000) unless caused by willful misconduct."
  }
];

// Mock auth context for testing
const mockAuthContext = {
  correlationId: 'test-correlation-123',
  user: { id: 'test-user' },
  orgId: 'test-org',
  requestId: 'test-request-123'
};

/**
 * Run citation extraction tests
 */
export async function runCitationTests() {
  console.log('🧪 Starting Citation Extraction Tests...\n');

  // Test 1: Extract citations from response
  console.log('📝 Test 1: Citation Extraction');
  const citationResponse = extractCitationsFromResponse(sampleAIResponse);
  console.log('Content:', citationResponse.content.substring(0, 100) + '...');
  console.log('Citations found:', citationResponse.citations.length);
  console.log('Citations:', JSON.stringify(citationResponse.citations, null, 2));
  console.log('✅ Extraction test complete\n');

  // Test 2: Validate citations against document
  console.log('🔍 Test 2: Citation Validation');
  const validationResult = validateCitations(
    citationResponse.citations,
    samplePageContents,
    mockAuthContext as any
  );
  console.log('Valid citations:', validationResult.validCitations.length);
  console.log('Invalid citations:', validationResult.invalidCitations.length);
  console.log('Accuracy:', (validationResult.accuracy * 100).toFixed(1) + '%');
  
     if (validationResult.invalidCitations.length > 0) {
     console.log('Invalid citation errors:');
     validationResult.invalidCitations.forEach((ic: any) => {
       console.log(`- Citation ${ic.citation.id}: ${ic.error}`);
     });
   }
  console.log('✅ Validation test complete\n');

  // Test 3: Fallback citation creation
  console.log('🔄 Test 3: Fallback Citations');
  const responseWithoutCitations = 'The contract mentions payment terms on page 3 and liability limits on p. 7.';
  const fallbackCitations = createFallbackCitations(responseWithoutCitations, samplePageContents);
  console.log('Fallback citations created:', fallbackCitations.length);
  console.log('Fallback citations:', JSON.stringify(fallbackCitations, null, 2));
  console.log('✅ Fallback test complete\n');

  // Test results summary
  console.log('📊 Test Summary:');
  console.log(`- Citation extraction: ${citationResponse.citations.length} citations found`);
  console.log(`- Validation accuracy: ${(validationResult.accuracy * 100).toFixed(1)}%`);
  console.log(`- Fallback citations: ${fallbackCitations.length} created`);
  console.log('\n🎉 All tests completed!');

  return {
    extraction: {
      citationsFound: citationResponse.citations.length,
      success: citationResponse.citations.length > 0
    },
    validation: {
      accuracy: validationResult.accuracy,
      validCount: validationResult.validCitations.length,
      invalidCount: validationResult.invalidCitations.length,
      success: validationResult.accuracy >= 0.8
    },
    fallback: {
      fallbackCount: fallbackCitations.length,
      success: fallbackCitations.length > 0
    }
  };
}

// Run tests if called directly
if (require.main === module) {
  runCitationTests().catch(console.error);
} 