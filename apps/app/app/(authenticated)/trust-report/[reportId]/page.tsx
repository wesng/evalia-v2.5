import { Badge } from '@repo/design-system/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@repo/design-system/components/ui/table';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle,
  Clock,
  FileText,
  XCircle,
} from 'lucide-react';

interface TrustReportPageProps {
  params: { reportId: string };
  searchParams: { url?: string };
}

interface FlaggedClause {
  clause: string;
  risk: 'Low' | 'Medium' | 'High';
  explanation: string;
  pageReference?: number;
  confidence?: number;
}

interface TrustReport {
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

async function getReportData(url: string): Promise<TrustReport | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      return null;
    }
    return await response.json();
  } catch {
    return null;
  }
}

function getRiskIcon(risk: string) {
  switch (risk) {
    case 'High':
      return <XCircle className="h-4 w-4" />;
    case 'Medium':
      return <AlertTriangle className="h-4 w-4" />;
    case 'Low':
      return <CheckCircle className="h-4 w-4" />;
    default:
      return <AlertTriangle className="h-4 w-4" />;
  }
}

function getConfidenceBadge(confidence?: number) {
  if (!confidence) {
    return null;
  }

  const percentage = Math.round(confidence * 100);
  const variant =
    confidence >= 0.8 ? 'default' : confidence >= 0.6 ? 'secondary' : 'outline';

  return (
    <Badge variant={variant} className="ml-2">
      {percentage}% confident
    </Badge>
  );
}

function formatAnalysisDate(timestamp?: string) {
  if (!timestamp) {
    return 'Unknown';
  }
  return new Date(timestamp).toLocaleString();
}

export default async function TrustReportPage({
  params,
  searchParams,
}: TrustReportPageProps) {
  if (!searchParams.url) {
    return (
      <div className="text-center text-red-500">Report URL not provided.</div>
    );
  }

  const report = await getReportData(searchParams.url);

  if (!report) {
    return (
      <div className="text-center text-red-500">
        Could not load the report. Please check the URL or try again later.
      </div>
    );
  }

  const scoreColor =
    report.trustScore >= 80
      ? 'text-green-600'
      : report.trustScore >= 60
        ? 'text-yellow-600'
        : 'text-red-600';

  return (
    <div className="container mx-auto max-w-4xl space-y-6 p-4">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <FileText className="h-6 w-6" />
            Vendor Trust Report
          </CardTitle>
          <CardDescription>Report ID: {params.reportId}</CardDescription>
        </CardHeader>
      </Card>

      {/* Trust Score */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Trust Score
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className={`font-bold text-7xl ${scoreColor}`}>
            {report.trustScore}
          </p>
          <p className="mt-2 text-muted-foreground">{report.summary}</p>
        </CardContent>
      </Card>

      {/* Document Metadata */}
      {report.documentMetadata && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Analysis Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <p className="font-medium text-sm">Pages Analyzed</p>
                <p className="font-bold text-2xl">
                  {report.documentMetadata.totalPages}
                </p>
              </div>
              <div>
                <p className="font-medium text-sm">Characters Processed</p>
                <p className="font-bold text-2xl">
                  {report.documentMetadata.charactersAnalyzed.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="font-medium text-sm">Analysis Completed</p>
                <p className="text-muted-foreground text-sm">
                  {formatAnalysisDate(
                    report.documentMetadata.analysisTimestamp
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Flagged Clauses */}
      <Card>
        <CardHeader>
          <CardTitle>Flagged Clauses</CardTitle>
          <CardDescription>
            The following items were identified during the automated analysis.
            {report.flaggedClauses.some(
              (clause) => clause.confidence !== undefined
            ) &&
              ' Confidence scores indicate how certain the AI is about each finding.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[100px]">Risk</TableHead>
                <TableHead>Clause</TableHead>
                <TableHead>Explanation</TableHead>
                <TableHead className="w-[120px]">Page</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.flaggedClauses.map((item, index) => (
                <TableRow key={index}>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge
                        variant={
                          item.risk === 'High'
                            ? 'destructive'
                            : item.risk === 'Medium'
                              ? 'secondary'
                              : 'default'
                        }
                        className="flex w-fit items-center gap-2"
                      >
                        {getRiskIcon(item.risk)}
                        {item.risk}
                      </Badge>
                      {getConfidenceBadge(item.confidence)}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{item.clause}</TableCell>
                  <TableCell>{item.explanation}</TableCell>
                  <TableCell>
                    {item.pageReference ? (
                      <Badge variant="outline">Page {item.pageReference}</Badge>
                    ) : (
                      <span className="text-muted-foreground text-sm">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Analysis Quality Notice */}
      {report.flaggedClauses.some(
        (clause) =>
          clause.clause.includes('MOCK') ||
          clause.clause.includes('DEVELOPMENT FALLBACK')
      ) && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-yellow-800">
              <AlertTriangle className="h-5 w-5" />
              Development Mode Notice
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-yellow-800">
              This report contains development/demo data. In production, this
              would show genuine AI analysis results.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
