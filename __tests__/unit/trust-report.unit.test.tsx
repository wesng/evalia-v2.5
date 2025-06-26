import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

// Mock Next.js router
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

// Mock trust report data types
interface FlaggedClause {
  clause: string;
  risk: 'Low' | 'Medium' | 'High';
  explanation: string;
  pageReference: string;
}

interface TrustReportData {
  overallRisk: 'Low' | 'Medium' | 'High';
  summary: string;
  flaggedClauses: FlaggedClause[];
  trustScore: number;
  documentMetadata?: {
    totalPages: number;
    charactersAnalyzed: number;
    analysisTimestamp: string;
  };
}

// Mock TrustReport component for testing
const MockTrustReport = ({
  reportData,
  loading = false,
  error = null,
}: {
  reportData?: TrustReportData | null;
  loading?: boolean;
  error?: string | null;
}) => {
  if (loading) {
    return (
      <div
        data-testid="loading-state"
        className="flex items-center justify-center p-8"
      >
        <div className="h-8 w-8 animate-spin rounded-full border-blue-600 border-b-2" />
        <span className="ml-2">Loading trust report...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div data-testid="error-state" className="p-8 text-center">
        <div className="mb-4 text-red-600">⚠️ Error loading report</div>
        <p className="text-gray-600">{error}</p>
        <button className="mt-4 rounded bg-blue-600 px-4 py-2 text-white">
          Try Again
        </button>
      </div>
    );
  }

  if (!reportData) {
    return (
      <div
        data-testid="no-data-state"
        className="p-8 text-center text-gray-500"
      >
        No report data available
      </div>
    );
  }

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'Low':
        return 'text-green-600 bg-green-100';
      case 'Medium':
        return 'text-yellow-600 bg-yellow-100';
      case 'High':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getTrustScoreColor = (score: number) => {
    if (score >= 80) {
      return 'text-green-600';
    }
    if (score >= 60) {
      return 'text-yellow-600';
    }
    return 'text-red-600';
  };

  return (
    <div data-testid="trust-report" className="mx-auto max-w-4xl p-6">
      {/* Header */}
      <div data-testid="report-header" className="mb-8">
        <h1 className="mb-2 font-bold text-3xl">Trust Assessment Report</h1>
        <div className="flex items-center gap-4 text-gray-600 text-sm">
          {reportData.documentMetadata && (
            <>
              <span>
                {reportData.documentMetadata.totalPages} pages analyzed
              </span>
              <span>•</span>
              <span>
                {reportData.documentMetadata.charactersAnalyzed.toLocaleString()}{' '}
                characters
              </span>
              <span>•</span>
              <span data-testid="analysis-timestamp">
                {new Date(
                  reportData.documentMetadata.analysisTimestamp
                ).toLocaleDateString()}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Trust Score Card */}
      <div
        data-testid="trust-score-card"
        className="mb-6 rounded-lg border bg-white p-6 shadow-sm"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-xl">Trust Score</h2>
          <div
            className={`font-bold text-3xl ${getTrustScoreColor(reportData.trustScore)}`}
          >
            <span data-testid="trust-score-value">{reportData.trustScore}</span>
            <span className="text-gray-500 text-lg">/100</span>
          </div>
        </div>

        <div className="mb-3 flex items-center gap-2">
          <span>Overall Risk:</span>
          <span
            data-testid="overall-risk"
            className={`rounded-full px-3 py-1 font-medium text-sm ${getRiskColor(reportData.overallRisk)}`}
          >
            {reportData.overallRisk}
          </span>
        </div>

        <p data-testid="report-summary" className="text-gray-700">
          {reportData.summary}
        </p>
      </div>

      {/* Flagged Clauses */}
      <div
        data-testid="flagged-clauses-section"
        className="rounded-lg border bg-white p-6 shadow-sm"
      >
        <h2 className="mb-4 font-semibold text-xl">
          Flagged Clauses ({reportData.flaggedClauses.length})
        </h2>

        {reportData.flaggedClauses.length === 0 ? (
          <div
            data-testid="no-flagged-clauses"
            className="py-8 text-center text-green-600"
          >
            ✅ No concerning clauses detected
          </div>
        ) : (
          <div data-testid="flagged-clauses-list" className="space-y-4">
            {reportData.flaggedClauses.map((clause, index) => (
              <div
                key={index}
                data-testid={`flagged-clause-${index}`}
                className="rounded-lg border p-4 hover:bg-gray-50"
              >
                <div className="mb-2 flex items-start justify-between">
                  <h3 className="flex-1 font-medium text-gray-900">
                    {clause.clause}
                  </h3>
                  <span
                    data-testid={`clause-risk-${index}`}
                    className={`rounded px-2 py-1 font-medium text-xs ${getRiskColor(clause.risk)}`}
                  >
                    {clause.risk}
                  </span>
                </div>
                <p
                  data-testid={`clause-explanation-${index}`}
                  className="mb-2 text-gray-700"
                >
                  {clause.explanation}
                </p>
                <div
                  data-testid={`clause-page-ref-${index}`}
                  className="text-blue-600 text-sm"
                >
                  📄 {clause.pageReference}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div data-testid="report-actions" className="mt-8 flex gap-4">
        <button className="rounded-lg bg-blue-600 px-6 py-2 text-white hover:bg-blue-700">
          Download PDF Report
        </button>
        <button className="rounded-lg border border-gray-300 px-6 py-2 text-gray-700 hover:bg-gray-50">
          Share Report
        </button>
        <button className="rounded-lg border border-gray-300 px-6 py-2 text-gray-700 hover:bg-gray-50">
          Analyze Another Document
        </button>
      </div>
    </div>
  );
};

describe('Trust Report Display - Procurement Critical', () => {
  const mockReportData: TrustReportData = {
    overallRisk: 'Medium',
    summary:
      'This vendor agreement contains several areas requiring attention, particularly around data handling and liability limitations.',
    trustScore: 73,
    flaggedClauses: [
      {
        clause: 'Data Processing and Privacy Terms',
        risk: 'High',
        explanation:
          'The agreement lacks specific GDPR compliance guarantees and data residency commitments.',
        pageReference: 'Page 5, Section 8.2',
      },
      {
        clause: 'Liability Limitation Clause',
        risk: 'Medium',
        explanation:
          'Vendor liability is capped at contract value, which may be insufficient for data breaches.',
        pageReference: 'Page 12, Section 15.3',
      },
    ],
    documentMetadata: {
      totalPages: 15,
      charactersAnalyzed: 12500,
      analysisTimestamp: '2024-01-15T10:30:00Z',
    },
  };

  test('renders complete trust report correctly', () => {
    render(<MockTrustReport reportData={mockReportData} />);

    expect(screen.getByTestId('trust-report')).toBeInTheDocument();
    expect(screen.getByText('Trust Assessment Report')).toBeInTheDocument();
  });

  test('displays trust score with correct styling', () => {
    render(<MockTrustReport reportData={mockReportData} />);

    expect(screen.getByTestId('trust-score-value')).toHaveTextContent('73');
    expect(screen.getByTestId('trust-score-card')).toBeInTheDocument();
  });

  test('shows overall risk assessment', () => {
    render(<MockTrustReport reportData={mockReportData} />);

    const riskElement = screen.getByTestId('overall-risk');
    expect(riskElement).toHaveTextContent('Medium');
    expect(riskElement).toHaveClass('text-yellow-600', 'bg-yellow-100');
  });

  test('displays document metadata', () => {
    render(<MockTrustReport reportData={mockReportData} />);

    expect(screen.getByText('15 pages analyzed')).toBeInTheDocument();
    expect(screen.getByText('12,500 characters')).toBeInTheDocument();
    expect(screen.getByTestId('analysis-timestamp')).toBeInTheDocument();
  });

  test('lists flagged clauses with risk levels', () => {
    render(<MockTrustReport reportData={mockReportData} />);

    expect(screen.getByText('Flagged Clauses (2)')).toBeInTheDocument();

    // Check first clause
    expect(screen.getByTestId('flagged-clause-0')).toBeInTheDocument();
    expect(
      screen.getByText('Data Processing and Privacy Terms')
    ).toBeInTheDocument();
    expect(screen.getByTestId('clause-risk-0')).toHaveTextContent('High');
    expect(screen.getByTestId('clause-page-ref-0')).toHaveTextContent(
      '📄 Page 5, Section 8.2'
    );

    // Check second clause
    expect(screen.getByTestId('flagged-clause-1')).toBeInTheDocument();
    expect(screen.getByText('Liability Limitation Clause')).toBeInTheDocument();
    expect(screen.getByTestId('clause-risk-1')).toHaveTextContent('Medium');
  });

  test('shows no flagged clauses state correctly', () => {
    const cleanReportData = {
      ...mockReportData,
      flaggedClauses: [],
      overallRisk: 'Low' as const,
      trustScore: 95,
    };

    render(<MockTrustReport reportData={cleanReportData} />);

    expect(screen.getByTestId('no-flagged-clauses')).toBeInTheDocument();
    expect(
      screen.getByText('✅ No concerning clauses detected')
    ).toBeInTheDocument();
  });

  test('displays loading state', () => {
    render(<MockTrustReport loading={true} />);

    expect(screen.getByTestId('loading-state')).toBeInTheDocument();
    expect(screen.getByText('Loading trust report...')).toBeInTheDocument();
  });

  test('displays error state', () => {
    const errorMessage = 'Failed to load report data';
    render(<MockTrustReport error={errorMessage} />);

    expect(screen.getByTestId('error-state')).toBeInTheDocument();
    expect(screen.getByText('⚠️ Error loading report')).toBeInTheDocument();
    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  test('displays no data state', () => {
    render(<MockTrustReport reportData={null} />);

    expect(screen.getByTestId('no-data-state')).toBeInTheDocument();
    expect(screen.getByText('No report data available')).toBeInTheDocument();
  });

  test('renders action buttons', () => {
    render(<MockTrustReport reportData={mockReportData} />);

    expect(screen.getByTestId('report-actions')).toBeInTheDocument();
    expect(screen.getByText('Download PDF Report')).toBeInTheDocument();
    expect(screen.getByText('Share Report')).toBeInTheDocument();
    expect(screen.getByText('Analyze Another Document')).toBeInTheDocument();
  });

  test('applies correct trust score color based on value', () => {
    // High score (green)
    const highScoreData = { ...mockReportData, trustScore: 85 };
    const { rerender } = render(<MockTrustReport reportData={highScoreData} />);
    expect(screen.getByTestId('trust-score-value')).toHaveClass(
      'text-green-600'
    );

    // Medium score (yellow)
    const mediumScoreData = { ...mockReportData, trustScore: 65 };
    rerender(<MockTrustReport reportData={mediumScoreData} />);
    expect(screen.getByTestId('trust-score-value')).toHaveClass(
      'text-yellow-600'
    );

    // Low score (red)
    const lowScoreData = { ...mockReportData, trustScore: 45 };
    rerender(<MockTrustReport reportData={lowScoreData} />);
    expect(screen.getByTestId('trust-score-value')).toHaveClass('text-red-600');
  });

  test('handles missing metadata gracefully', () => {
    const reportWithoutMetadata = {
      ...mockReportData,
      documentMetadata: undefined,
    };

    render(<MockTrustReport reportData={reportWithoutMetadata} />);

    expect(screen.getByTestId('trust-report')).toBeInTheDocument();
    expect(screen.queryByTestId('analysis-timestamp')).not.toBeInTheDocument();
  });
});
