'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { Badge } from '@repo/design-system/components/ui/badge';
import { ShieldCheck, MessageCircle, ArrowRight, BarChart3, FileText, Zap } from 'lucide-react';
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
    <div className="min-h-screen bg-neutral-50 p-6">
      <div className="max-w-4xl mx-auto">
        
        {/* Header Section */}
        <div className="text-center mb-10">
          <div className="flex items-center justify-center mb-4">
            <div className="p-3 bg-primary-600 rounded-xl shadow-lg">
              <ShieldCheck className="w-8 h-8 text-white" />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-neutral-900 mb-3">
            Intelligent Document Analysis
          </h1>
          <p className="text-lg text-neutral-600 max-w-2xl mx-auto">
            Upload vendor documents and leverage AI-powered analysis for compliance, 
            risk assessment, and procurement intelligence.
          </p>
          <Badge variant="secondary" className="mt-4 bg-primary-50 text-primary-700 border-primary-200">
            Powered by Evalia AI
          </Badge>
        </div>

        {/* Primary Action Card */}
        <Card className="border-2 border-primary-200 bg-primary-50 shadow-lg mb-8 hover:shadow-xl transition-all duration-300">
          <CardContent className="p-8">
            <div className="flex items-start gap-6">
              <div className="p-4 bg-primary-600 rounded-xl shadow-md">
                <MessageCircle className="w-8 h-8 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <h2 className="text-2xl font-bold text-neutral-900">AI Document Assistant</h2>
                  <Badge className="bg-success-100 text-success-800 border-success-200">
                    Recommended
                  </Badge>
                </div>
                <p className="text-neutral-700 text-lg mb-6 leading-relaxed">
                  Our most advanced analysis tool. Upload documents and engage in natural conversations 
                  to analyze compliance requirements, security policies, privacy terms, financial risks, 
                  and procurement terms. Get comprehensive insights or ask specific questions.
                </p>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-primary-600 rounded-full"></div>
                    <span className="text-sm font-medium text-neutral-700">Multi-format Support</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-primary-600 rounded-full"></div>
                    <span className="text-sm font-medium text-neutral-700">Real-time Analysis</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-primary-600 rounded-full"></div>
                    <span className="text-sm font-medium text-neutral-700">Interactive Q&A</span>
                  </div>
                </div>
                
                <Button 
                  onClick={handleUnifiedInterface} 
                  size="lg"
                  className="bg-primary-600 hover:bg-primary-700 text-white shadow-lg hover:shadow-xl transition-all duration-200"
                >
                  Start Analysis
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Specialized Tools Section */}
        <div className="mb-8">
          <div className="text-center mb-6">
            <h3 className="text-xl font-semibold text-neutral-800 mb-2">
              Specialized Analysis Tools
            </h3>
            <p className="text-neutral-600">
              Purpose-built tools for specific use cases and workflows
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Trust Score Analysis */}
            <Card className="border border-neutral-200 hover:border-success-300 hover:shadow-lg transition-all duration-300 cursor-pointer bg-white" onClick={handleTrustAnalysis}>
              <CardContent className="p-6">
                <div className="flex items-start gap-4 mb-4">
                  <div className="p-3 bg-success-100 rounded-lg">
                    <BarChart3 className="w-6 h-6 text-success-700" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-neutral-900 mb-2">Trust Score Analysis</h4>
                    <p className="text-neutral-600 text-sm mb-4 leading-relaxed">
                      Generate automated vendor trust scores with comprehensive risk assessment reports. 
                      Ideal for procurement teams evaluating multiple suppliers.
                    </p>
                  </div>
                </div>
                
                <div className="space-y-2 mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-success-500 rounded-full"></div>
                    <span className="text-xs text-neutral-600">Automated scoring algorithm</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-success-500 rounded-full"></div>
                    <span className="text-xs text-neutral-600">Compliance verification</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-success-500 rounded-full"></div>
                    <span className="text-xs text-neutral-600">Risk categorization</span>
                  </div>
                </div>
                
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full border-success-300 text-success-700 hover:bg-success-50"
                >
                  Generate Trust Report
                </Button>
              </CardContent>
            </Card>

            {/* Document Q&A */}
            <Card className="border border-neutral-200 hover:border-info-300 hover:shadow-lg transition-all duration-300 cursor-pointer bg-white" onClick={handleDocumentChat}>
              <CardContent className="p-6">
                <div className="flex items-start gap-4 mb-4">
                  <div className="p-3 bg-info-100 rounded-lg">
                    <MessageCircle className="w-6 h-6 text-info-700" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-neutral-900 mb-2">Document Q&A</h4>
                    <p className="text-neutral-600 text-sm mb-4 leading-relaxed">
                      Upload documents and ask specific questions about their contents. 
                      Perfect for contract review and detailed term analysis.
                    </p>
                  </div>
                </div>
                
                <div className="space-y-2 mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-info-500 rounded-full"></div>
                    <span className="text-xs text-neutral-600">Natural language queries</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-info-500 rounded-full"></div>
                    <span className="text-xs text-neutral-600">Contextual responses</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-info-500 rounded-full"></div>
                    <span className="text-xs text-neutral-600">Citation tracking</span>
                  </div>
                </div>
                
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full border-info-300 text-info-700 hover:bg-info-50"
                >
                  Start Document Chat
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Features Section */}
        <Card className="border border-neutral-200 bg-white shadow-sm">
          <CardContent className="p-6">
            <div className="text-center mb-6">
              <h3 className="text-lg font-semibold text-neutral-900 mb-2">
                Enterprise-Grade Document Intelligence
              </h3>
              <p className="text-neutral-600 text-sm">
                Built for procurement professionals who demand accuracy, speed, and insight
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="p-3 bg-primary-100 rounded-xl w-fit mx-auto mb-3">
                  <FileText className="w-6 h-6 text-primary-600" />
                </div>
                <h4 className="font-medium text-neutral-900 mb-2">Multi-Format Support</h4>
                <p className="text-xs text-neutral-600">
                  PDF, Word, Excel, and more. Extract insights from any document format.
                </p>
              </div>
              
              <div className="text-center">
                <div className="p-3 bg-warning-100 rounded-xl w-fit mx-auto mb-3">
                  <Zap className="w-6 h-6 text-warning-600" />
                </div>
                <h4 className="font-medium text-neutral-900 mb-2">Lightning Fast</h4>
                <p className="text-xs text-neutral-600">
                  Process documents in seconds, not hours. Get immediate insights.
                </p>
              </div>
              
              <div className="text-center">
                <div className="p-3 bg-success-100 rounded-xl w-fit mx-auto mb-3">
                  <ShieldCheck className="w-6 h-6 text-success-600" />
                </div>
                <h4 className="font-medium text-neutral-900 mb-2">GDPR Compliant</h4>
                <p className="text-xs text-neutral-600">
                  Enterprise security and privacy. Your data stays protected.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center mt-8 text-xs text-neutral-500">
          All analysis tools support PDF documents and provide AI-powered insights for procurement intelligence
        </div>
      </div>
    </div>
  );
} 