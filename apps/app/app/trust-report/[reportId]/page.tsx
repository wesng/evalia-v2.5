import { type FinalReport } from '@repo/ai';
import { Badge } from '@repo/design-system/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@repo/design-system/components/ui/table';
import { Circle, AlertTriangle, CheckCircle } from 'lucide-react';

interface TrustReportPageProps {
  params: { reportId: string };
  searchParams: { url?: string };
}

async function getReportData(url: string): Promise<FinalReport | null> {
  try {
    const response = await fetch(url, { cache: 'no-store' }); // Don't cache the report
    if (!response.ok) {
      console.error('Failed to fetch report:', response.statusText);
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching or parsing report data:', error);
    return null;
  }
}

function getRiskIcon(risk: 'Low' | 'Medium' | 'High') {
  switch (risk) {
    case 'High':
      return <AlertTriangle className="h-5 w-5 text-red-500" />;
    case 'Medium':
      return <Circle className="h-5 w-5 text-yellow-500" />;
    case 'Low':
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    default:
      return null;
  }
}

export default async function TrustReportPage({ params, searchParams }: TrustReportPageProps) {
  if (!searchParams.url) {
    return <div className="text-center text-red-500">Report URL not provided.</div>;
  }

  const report = await getReportData(searchParams.url);

  if (!report) {
    return <div className="text-center text-red-500">Could not load the report. Please check the URL or try again later.</div>;
  }

  const scoreColor = report.trustScore >= 80 ? 'text-green-600' : report.trustScore >= 60 ? 'text-yellow-600' : 'text-red-600';

  return (
    <div className="container mx-auto max-w-4xl p-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Vendor Trust Report</CardTitle>
          <CardDescription>Report ID: {params.reportId}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Trust Score</CardTitle>
            </CardHeader>
            <CardContent>
              <p className={`text-7xl font-bold ${scoreColor}`}>{report.trustScore}</p>
              <p className="text-muted-foreground">{report.summary}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Flagged Clauses</CardTitle>
              <CardDescription>The following items were flagged during the automated analysis.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">Risk</TableHead>
                    <TableHead>Clause</TableHead>
                    <TableHead>Explanation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.flaggedClauses.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell>
                        <Badge variant={item.risk === 'High' ? 'destructive' : 'secondary'} className="flex items-center gap-2">
                          {getRiskIcon(item.risk)}
                          {item.risk}
                        </Badge>
                      </TableCell>
                      <TableCell>{item.clause}</TableCell>
                      <TableCell>{item.explanation}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  );
} 