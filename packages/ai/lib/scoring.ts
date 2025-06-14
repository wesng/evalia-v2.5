import { type AnalysisReport } from './scanner';

/**
 * Defines the structure for the final report, including the analysis
 * from the AI and the calculated Trust Score.
 */
export interface FinalReport extends AnalysisReport {
  trustScore: number;
}

const BASE_SCORE = 70;
const MAX_SCORE = 100;
const MIN_SCORE = 0;

/**
 * Calculates a Trust Score based on the analysis of a document.
 * @param report The analysis report from the AI scanner.
 * @returns A numerical score between 0 and 100.
 */
export function calculateTrustScore(report: AnalysisReport): number {
  let score = BASE_SCORE;

  const findingTriggers: Record<string, number> = {
    'soc2': 10,
    'sandbox': -10,
    'limitation of liability': -5,
    'data privacy': -5,
  };

  report.flaggedClauses.forEach(finding => {
    const clauseText = finding.clause.toLowerCase();
    for (const trigger in findingTriggers) {
      if (clauseText.includes(trigger)) {
        score += findingTriggers[trigger];
      }
    }
  });

  // Clamp the score to be within the 0-100 range
  return Math.max(MIN_SCORE, Math.min(MAX_SCORE, score));
} 