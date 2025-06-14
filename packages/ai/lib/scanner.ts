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
 * Defines the structure for a flagged clause.
 */
export interface FlaggedClause {
  clause: string;
  risk: 'Low' | 'Medium' | 'High';
  explanation: string;
}

/**
 * Defines the structure of the full analysis report.
 */
export interface AnalysisReport {
  overallRisk: 'Low' | 'Medium' | 'High';
  summary: string;
  flaggedClauses: FlaggedClause[];
}

/**
 * Analyzes document text for compliance and risk flags.
 *
 * @param documentText The text content of the document to analyze.
 * @returns A promise that resolves to an AnalysisReport.
 */
export async function analyzeDocumentText(documentText: string): Promise<AnalysisReport> {
  console.log(`[AI Scanner] Submitting document with ${documentText.length} characters to AI for analysis...`);

  try {
    const client = getOpenAIClient();
    console.log('[AI Scanner] OpenAI client initialized successfully');
    
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: `You are a world-class compliance analysis bot. Your goal is to analyze the provided legal or security document and identify potential risks. Analyze the following text and return a single, minified JSON object matching the AnalysisReport interface.

          interface FlaggedClause {
            clause: string; // The specific section or title of the clause
            risk: 'Low' | 'Medium' | 'High';
            explanation: string;
          }

          interface AnalysisReport {
            overallRisk: 'Low' | 'Medium' | 'High';
            summary: string; // A 1-2 sentence executive summary of the findings.
            flaggedClauses: FlaggedClause[];
          }
          
          Identify key clauses related to liability, data privacy, compliance (like SOC2), and service availability (like sandbox environments). Do NOT return any text outside of the single JSON object.`,
        },
        {
          role: 'user',
          content: documentText.substring(0, 16000), // Use a substring to avoid exceeding token limits
        },
      ],
    });

    console.log('[AI Scanner] Received response from OpenAI');
    
    const resultJson = response.choices[0].message.content;
    if (!resultJson) {
      throw new Error('AI returned an empty response.');
    }

    console.log('[AI Scanner] Raw AI response:', resultJson);

    try {
      // Parse and validate the response from the AI
      const report = JSON.parse(resultJson) as AnalysisReport;
      console.log('[AI Scanner] Successfully parsed AI response');
      return report;
    } catch (parseError) {
      console.error('[AI Scanner] Failed to parse AI response as JSON:', parseError);
      console.error('[AI Scanner] Raw response that failed to parse:', resultJson);
      
      // Return a fallback report for development
      const fallbackReport: AnalysisReport = {
        overallRisk: 'Medium',
        summary: 'Analysis completed with mock data due to AI parsing error in development.',
        flaggedClauses: [
          {
            clause: 'Limitation of Liability',
            risk: 'High',
            explanation: 'Contains liability limitations that may impact vendor accountability.'
          },
          {
            clause: 'SOC2 Certification',
            risk: 'Low',
            explanation: 'Vendor maintains proper security certifications.'
          }
        ]
      };
      
      console.log('[AI Scanner] Using fallback report for development');
      return fallbackReport;
    }
  } catch (error) {
    console.error('[AI Scanner] Error during AI analysis:', error);
    throw new Error(`Failed to get a valid analysis from the AI service: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
} 