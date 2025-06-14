import OpenAI from 'openai';

let openai: OpenAI | null = null;

/**
 * Lazily initializes and returns a singleton instance of the OpenAI client.
 * This prevents the server from crashing on startup if the API key is missing.
 * @returns An instance of the OpenAI client.
 */
function getOpenAIClient(): OpenAI {
  if (!openai) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('The OPENAI_API_KEY environment variable is missing or empty.');
    }
    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  return openai;
}

/**
 * Defines the structure for a flagged clause with page reference.
 */
export interface FlaggedClause {
  clause: string;
  risk: 'Low' | 'Medium' | 'High';
  explanation: string;
  pageReference?: number;
  confidence: number; // 0-1 scale
}

/**
 * Defines the structure of the full analysis report.
 */
export interface AnalysisReport {
  overallRisk: 'Low' | 'Medium' | 'High';
  summary: string;
  flaggedClauses: FlaggedClause[];
  documentMetadata: {
    totalPages: number;
    charactersAnalyzed: number;
    analysisTimestamp: string;
  };
}

/**
 * Retry wrapper for API calls
 */
async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 2,
  delay: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      if (attempt < maxRetries) {
        console.warn(`[AI Scanner] Attempt ${attempt + 1} failed, retrying in ${delay}ms:`, lastError.message);
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2; // Exponential backoff
      }
    }
  }
  
  throw lastError!;
}

/**
 * Parse JSON with better error handling
 */
function parseAIResponse(jsonString: string): AnalysisReport {
  try {
    const parsed = JSON.parse(jsonString);
    
    // Validate required fields
    if (!parsed.overallRisk || !parsed.summary || !Array.isArray(parsed.flaggedClauses)) {
      throw new Error('Invalid response structure from AI');
    }
    
    return parsed as AnalysisReport;
  } catch (error) {
    // Try to extract JSON from response if it's wrapped in extra text
    const jsonMatch = jsonString.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const cleanJson = jsonMatch[0];
        const parsed = JSON.parse(cleanJson);
        console.log('[AI Scanner] Successfully extracted JSON from wrapped response');
        return parsed as AnalysisReport;
      } catch (nestedError) {
        // Fall through to original error
      }
    }
    
    throw new Error(`Failed to parse AI response as JSON: ${error instanceof Error ? error.message : 'Unknown parsing error'}`);
  }
}

/**
 * Analyzes document text for compliance and risk flags.
 *
 * @param documentText The text content of the document to analyze.
 * @param pageContents Optional page-by-page content for reference tracking
 * @returns A promise that resolves to an AnalysisReport.
 */
export async function analyzeDocumentText(
  documentText: string, 
  pageContents?: Array<{ pageNumber: number; text: string }>
): Promise<AnalysisReport> {
  console.log(`[AI Scanner] Submitting document with ${documentText.length} characters to AI for analysis...`);

  // Truncate document to avoid token limits
  const maxChars = 15000;
  const truncatedText = documentText.length > maxChars 
    ? documentText.substring(0, maxChars) + '\n\n[DOCUMENT TRUNCATED FOR ANALYSIS]'
    : documentText;

  const analysisOperation = async (): Promise<AnalysisReport> => {
    const client = getOpenAIClient();
    console.log('[AI Scanner] OpenAI client initialized successfully');
    
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.1, // Lower temperature for more consistent JSON
      response_format: { type: "json_object" }, // Force JSON response
      messages: [
        {
          role: 'system',
          content: `You are a world-class compliance analysis expert. Analyze the provided legal/security document and return a JSON object with your findings.

Required JSON structure:
{
  "overallRisk": "Low" | "Medium" | "High",
  "summary": "1-2 sentence executive summary",
  "flaggedClauses": [
    {
      "clause": "Specific clause title/text (be precise)",
      "risk": "Low" | "Medium" | "High", 
      "explanation": "Why this clause is concerning/beneficial",
      "confidence": 0.85 (0-1 scale for how confident you are)
    }
  ],
  "documentMetadata": {
    "totalPages": ${pageContents?.length || 1},
    "charactersAnalyzed": ${truncatedText.length},
    "analysisTimestamp": "${new Date().toISOString()}"
  }
}

Focus on: liability limitations, data privacy, security certifications (SOC2, ISO27001), indemnification, service level agreements, termination clauses, data handling requirements.

Return ONLY the JSON object, no other text.`,
        },
        {
          role: 'user',
          content: truncatedText,
        },
      ],
    });

    const resultJson = response.choices[0].message.content;
    if (!resultJson) {
      throw new Error('AI returned an empty response.');
    }

    console.log('[AI Scanner] Raw AI response length:', resultJson.length);
    console.log('[AI Scanner] Raw AI response preview:', resultJson.substring(0, 200) + '...');

    return parseAIResponse(resultJson);
  };

  try {
    const report = await withRetry(analysisOperation, 2, 1000);
    console.log('[AI Scanner] Successfully parsed AI response');
    console.log(`[AI Scanner] Found ${report.flaggedClauses.length} flagged clauses`);
    return report;
    
  } catch (error) {
    console.error('[AI Scanner] All retry attempts failed:', error);
    
    // In production, fail fast - don't hide AI failures with fake data
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`AI analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
    
    // Only use fallback in development
    console.warn('[AI Scanner] Using fallback report for development only');
    const fallbackReport: AnalysisReport = {
      overallRisk: 'Medium',
      summary: 'DEVELOPMENT FALLBACK: AI analysis failed. This is mock data for development purposes only.',
      flaggedClauses: [
        {
          clause: 'MOCK: Limitation of Liability',
          risk: 'High',
          explanation: 'DEVELOPMENT FALLBACK: This is not real analysis data.',
          confidence: 0.0
        }
      ],
      documentMetadata: {
        totalPages: pageContents?.length || 1,
        charactersAnalyzed: truncatedText.length,
        analysisTimestamp: new Date().toISOString()
      }
    };
    
    return fallbackReport;
  }
} 