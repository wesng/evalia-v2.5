'use client';

import { Badge } from '@repo/design-system/components/ui/badge';
import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent } from '@repo/design-system/components/ui/card';
import {
  ArrowRight,
  BarChart3,
  FileText,
  MessageCircle,
  ShieldCheck,
  Zap,
} from 'lucide-react';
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
      <div className="mx-auto max-w-4xl">
        {/* Header Section */}
        <div className="mb-10 text-center">
          <div className="mb-4 flex items-center justify-center">
            <div className="rounded-xl bg-primary-600 p-3 shadow-lg">
              <ShieldCheck className="h-8 w-8 text-white" />
            </div>
          </div>
          <h1 className="mb-3 font-bold text-3xl text-neutral-900">
            Intelligent Document Analysis
          </h1>
          <p className="mx-auto max-w-2xl text-lg text-neutral-600">
            Upload vendor documents and leverage AI-powered analysis for
            compliance, risk assessment, and procurement intelligence.
          </p>
          <Badge
            variant="secondary"
            className="mt-4 border-primary-200 bg-primary-50 text-primary-700"
          >
            Powered by Evalia AI
          </Badge>
        </div>

        {/* Primary Action Card */}
        <Card className="mb-8 border-2 border-primary-200 bg-primary-50 shadow-lg transition-all duration-300 hover:shadow-xl">
          <CardContent className="p-8">
            <div className="flex items-start gap-6">
              <div className="rounded-xl bg-primary-600 p-4 shadow-md">
                <MessageCircle className="h-8 w-8 text-white" />
              </div>
              <div className="flex-1">
                <div className="mb-3 flex items-center gap-3">
                  <h2 className="font-bold text-2xl text-neutral-900">
                    AI Document Assistant
                  </h2>
                  <Badge className="border-success-200 bg-success-100 text-success-800">
                    Recommended
                  </Badge>
                </div>
                <p className="mb-6 text-lg text-neutral-700 leading-relaxed">
                  Our most advanced analysis tool. Upload documents and engage
                  in natural conversations to analyze compliance requirements,
                  security policies, privacy terms, financial risks, and
                  procurement terms. Get comprehensive insights or ask specific
                  questions.
                </p>

                <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-2 rounded-full bg-primary-600" />
                    <span className="font-medium text-neutral-700 text-sm">
                      Multi-format Support
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-2 rounded-full bg-primary-600" />
                    <span className="font-medium text-neutral-700 text-sm">
                      Real-time Analysis
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-2 rounded-full bg-primary-600" />
                    <span className="font-medium text-neutral-700 text-sm">
                      Interactive Q&A
                    </span>
                  </div>
                </div>

                <Button
                  onClick={handleUnifiedInterface}
                  size="lg"
                  className="bg-primary-600 text-white shadow-lg transition-all duration-200 hover:bg-primary-700 hover:shadow-xl"
                >
                  Start Analysis
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Specialized Tools Section */}
        <div className="mb-8">
          <div className="mb-6 text-center">
            <h3 className="mb-2 font-semibold text-neutral-800 text-xl">
              Specialized Analysis Tools
            </h3>
            <p className="text-neutral-600">
              Purpose-built tools for specific use cases and workflows
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Trust Score Analysis */}
            <Card
              className="cursor-pointer border border-neutral-200 bg-white transition-all duration-300 hover:border-success-300 hover:shadow-lg"
              onClick={handleTrustAnalysis}
            >
              <CardContent className="p-6">
                <div className="mb-4 flex items-start gap-4">
                  <div className="rounded-lg bg-success-100 p-3">
                    <BarChart3 className="h-6 w-6 text-success-700" />
                  </div>
                  <div className="flex-1">
                    <h4 className="mb-2 font-semibold text-lg text-neutral-900">
                      Trust Score Analysis
                    </h4>
                    <p className="mb-4 text-neutral-600 text-sm leading-relaxed">
                      Generate automated vendor trust scores with comprehensive
                      risk assessment reports. Ideal for procurement teams
                      evaluating multiple suppliers.
                    </p>
                  </div>
                </div>

                <div className="mb-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-success-500" />
                    <span className="text-neutral-600 text-xs">
                      Automated scoring algorithm
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-success-500" />
                    <span className="text-neutral-600 text-xs">
                      Compliance verification
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-success-500" />
                    <span className="text-neutral-600 text-xs">
                      Risk categorization
                    </span>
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
            <Card
              className="cursor-pointer border border-neutral-200 bg-white transition-all duration-300 hover:border-info-300 hover:shadow-lg"
              onClick={handleDocumentChat}
            >
              <CardContent className="p-6">
                <div className="mb-4 flex items-start gap-4">
                  <div className="rounded-lg bg-info-100 p-3">
                    <MessageCircle className="h-6 w-6 text-info-700" />
                  </div>
                  <div className="flex-1">
                    <h4 className="mb-2 font-semibold text-lg text-neutral-900">
                      Document Q&A
                    </h4>
                    <p className="mb-4 text-neutral-600 text-sm leading-relaxed">
                      Upload documents and ask specific questions about their
                      contents. Perfect for contract review and detailed term
                      analysis.
                    </p>
                  </div>
                </div>

                <div className="mb-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-info-500" />
                    <span className="text-neutral-600 text-xs">
                      Natural language queries
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-info-500" />
                    <span className="text-neutral-600 text-xs">
                      Contextual responses
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-info-500" />
                    <span className="text-neutral-600 text-xs">
                      Citation tracking
                    </span>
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
            <div className="mb-6 text-center">
              <h3 className="mb-2 font-semibold text-lg text-neutral-900">
                Enterprise-Grade Document Intelligence
              </h3>
              <p className="text-neutral-600 text-sm">
                Built for procurement professionals who demand accuracy, speed,
                and insight
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="text-center">
                <div className="mx-auto mb-3 w-fit rounded-xl bg-primary-100 p-3">
                  <FileText className="h-6 w-6 text-primary-600" />
                </div>
                <h4 className="mb-2 font-medium text-neutral-900">
                  Multi-Format Support
                </h4>
                <p className="text-neutral-600 text-xs">
                  PDF, Word, Excel, and more. Extract insights from any document
                  format.
                </p>
              </div>

              <div className="text-center">
                <div className="mx-auto mb-3 w-fit rounded-xl bg-warning-100 p-3">
                  <Zap className="h-6 w-6 text-warning-600" />
                </div>
                <h4 className="mb-2 font-medium text-neutral-900">
                  Lightning Fast
                </h4>
                <p className="text-neutral-600 text-xs">
                  Process documents in seconds, not hours. Get immediate
                  insights.
                </p>
              </div>

              <div className="text-center">
                <div className="mx-auto mb-3 w-fit rounded-xl bg-success-100 p-3">
                  <ShieldCheck className="h-6 w-6 text-success-600" />
                </div>
                <h4 className="mb-2 font-medium text-neutral-900">
                  GDPR Compliant
                </h4>
                <p className="text-neutral-600 text-xs">
                  Enterprise security and privacy. Your data stays protected.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="mt-8 text-center text-neutral-500 text-xs">
          All analysis tools support PDF documents and provide AI-powered
          insights for procurement intelligence
        </div>
      </div>
    </div>
  );
}
