'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { BarChart3, MessageCircle, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function TrustUploadPage() {
  const router = useRouter();

  const handleTrustAnalysis = () => {
    router.push('/chat?mode=trust-analysis');
  };

  const handleDocumentChat = () => {
    router.push('/chat?mode=document-chat');
  };

  const handleUnifiedInterface = () => {
    router.push('/chat');
  };

  return (
    <div className="flex justify-center items-center min-h-screen p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <CardTitle>Document Analysis</CardTitle>
          <CardDescription>
            Choose how you'd like to analyze your vendor documents
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          
          {/* Unified Interface - Primary Option */}
          <Card className="border-2 border-blue-200 bg-blue-50">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <MessageCircle className="w-6 h-6 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-lg mb-2">AI Document Assistant</h3>
                  <p className="text-muted-foreground mb-4">
                    Upload documents and have natural conversations to analyze compliance, security, 
                    privacy terms, and more. Ask specific questions or get comprehensive analysis.
                  </p>
                  <Button onClick={handleUnifiedInterface} className="w-full">
                    Start Analysis
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Legacy Options */}
          <div className="border-t pt-6">
            <h4 className="text-sm font-medium text-muted-foreground mb-4 text-center">
              Or use specialized tools
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Trust Score Analysis */}
              <Card className="cursor-pointer hover:border-gray-300 transition-colors" onClick={handleTrustAnalysis}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <BarChart3 className="w-5 h-5 text-green-600" />
                    <h4 className="font-medium">Trust Score</h4>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    Generate automated trust scores and risk analysis reports.
                  </p>
                  <Button variant="outline" size="sm" className="w-full">
                    Generate Report
                  </Button>
                </CardContent>
              </Card>

              {/* Document Chat */}
              <Card className="cursor-pointer hover:border-gray-300 transition-colors" onClick={handleDocumentChat}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <MessageCircle className="w-5 h-5 text-blue-600" />
                    <h4 className="font-medium">Ask Questions</h4>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    Upload documents and ask specific questions about their contents.
                  </p>
                  <Button variant="outline" size="sm" className="w-full">
                    Start Chat
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="text-center text-xs text-muted-foreground pt-4 border-t">
            All analysis tools support PDF documents and provide AI-powered insights
          </div>
        </CardContent>
      </Card>
    </div>
  );
} 