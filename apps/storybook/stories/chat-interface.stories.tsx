import type { Meta, StoryObj } from '@storybook/react';
import React from 'react';

// Mock ChatInterface since we're testing the interface patterns
const MockChatInterface = ({ 
  variant = 'empty',
  mode = 'document-chat'
}: { 
  variant?: 'empty' | 'loading' | 'streaming' | 'error' | 'happy-path';
  mode?: 'document-chat' | 'trust-analysis';
}) => {
  const renderContent = () => {
    switch (variant) {
      case 'loading':
        return (
          <div className="flex h-96 items-center justify-center">
            <div className="text-center">
              <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
              <p className="text-gray-600">Processing document...</p>
            </div>
          </div>
        );
      
      case 'streaming':
        return (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded bg-green-50 p-2">
              <span>📄</span>
              <span>vendor-contract.pdf</span>
            </div>
            <div className="rounded-lg bg-gray-100 p-3">
              <div className="mb-1 font-medium text-sm">AI Assistant</div>
              <div>
                Based on your document analysis, I can identify several key risk factors...
                <span className="ml-1 animate-pulse">|</span>
              </div>
            </div>
          </div>
        );
      
      case 'error':
        return (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4">
            <div className="flex items-center gap-2">
              <span className="text-red-600">⚠️</span>
              <span className="font-medium text-red-800">Upload Failed</span>
            </div>
            <p className="mt-1 text-red-700 text-sm">
              Unable to process document. Please try again with a valid PDF file.
            </p>
          </div>
        );
      
      case 'happy-path':
        return (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded bg-green-50 p-2">
              <span>📄</span>
              <span>procurement-contract.pdf</span>
            </div>
            
            <div className="rounded-lg bg-blue-100 p-3">
              <div className="mb-1 font-medium text-sm">You</div>
              <div>What are the key compliance requirements in this contract?</div>
            </div>
            
            <div className="rounded-lg bg-gray-100 p-3">
              <div className="mb-1 font-medium text-sm">AI Assistant</div>
              <div>
                Based on my analysis of your procurement contract, I've identified the following key compliance requirements:
                
                <ul className="mt-2 list-disc pl-4">
                  <li>SOC 2 Type II certification required for all data processors</li>
                  <li>GDPR compliance for EU data handling</li>
                  <li>Quarterly security audits and reporting</li>
                  <li>Data retention policies must align with local regulations</li>
                </ul>
                
                Would you like me to analyze any specific clauses in more detail?
              </div>
            </div>
          </div>
        );
      
      default: // empty
        return (
          <div className="mt-8 text-center text-gray-500">
            {mode === 'trust-analysis' 
              ? 'Upload a document to generate trust scores and risk assessments'
              : 'Upload a document to start the analysis'
            }
          </div>
        );
    }
  };

  return (
    <div data-testid="chat-interface" className="flex h-full max-h-96 flex-col border">
      <div data-testid="chat-header" className="border-b p-4">
        <h1 className="font-semibold text-xl">
          {mode === 'trust-analysis' ? 'Trust Score Analysis' : 'Document Assistant'}
        </h1>
        {mode === 'trust-analysis' && (
          <p className="text-gray-600 text-sm">
            Upload a document to generate trust scores and risk assessments
          </p>
        )}
      </div>

      <div data-testid="messages-area" className="flex-1 overflow-y-auto p-4">
        {renderContent()}
      </div>

      <form data-testid="message-form" className="border-t p-4">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder={
              variant === 'empty' 
                ? 'Upload a document first...'
                : 'Ask about compliance, risks, or key terms...'
            }
            disabled={variant === 'empty' || variant === 'loading'}
            data-testid="message-input"
            className="flex-1 rounded-lg border px-3 py-2 disabled:bg-gray-100"
          />
          <button
            type="submit"
            disabled={variant === 'empty' || variant === 'loading'}
            data-testid="send-button"
            className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:bg-gray-300"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
};

const meta: Meta<typeof MockChatInterface> = {
  title: 'Chat/Interface',
  component: MockChatInterface,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: 'Chat interface component with various states for document analysis and trust scoring.',
      },
    },
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['empty', 'loading', 'streaming', 'error', 'happy-path'],
      description: 'Current state of the chat interface',
    },
    mode: {
      control: 'select', 
      options: ['document-chat', 'trust-analysis'],
      description: 'Interface mode for different use cases',
    },
  },
};

export default meta;
type Story = StoryObj<typeof MockChatInterface>;

export const Empty: Story = {
  args: {
    variant: 'empty',
    mode: 'document-chat',
  },
};

export const Loading: Story = {
  args: {
    variant: 'loading',
    mode: 'document-chat',
  },
};

export const Streaming: Story = {
  args: {
    variant: 'streaming',
    mode: 'document-chat',
  },
};

export const Error: Story = {
  args: {
    variant: 'error',
    mode: 'document-chat',
  },
};

export const HappyPath: Story = {
  args: {
    variant: 'happy-path',
    mode: 'document-chat',
  },
};

export const TrustAnalysisMode: Story = {
  args: {
    variant: 'empty',
    mode: 'trust-analysis',
  },
}; 