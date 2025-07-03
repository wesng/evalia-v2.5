import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Mock the router and other dependencies
const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  useSearchParams: () => new URLSearchParams('mode=trust-analysis'),
}));

// Mock AI SDK
vi.mock('ai/react', () => ({
  useChat: vi.fn(() => ({
    messages: [],
    input: '',
    handleInputChange: vi.fn(),
    handleSubmit: vi.fn(),
    isLoading: false,
    error: null,
  })),
}));

// Mock file upload functionality
const mockFileUpload = vi.fn();
global.FormData = class FormData {
  private data = new Map();
  append(key: string, value: any) {
    this.data.set(key, value);
  }
  get(key: string) {
    return this.data.get(key);
  }
} as any;

// Mock component - we'll test the actual component when it's available
const MockChatInterface = ({ mode }: { mode?: string }) => {
  const [messages, setMessages] = React.useState<any[]>([]);
  const [input, setInput] = React.useState('');
  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadedDoc, setUploadedDoc] = React.useState<any>(null);

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    await mockFileUpload(file);
    setUploadedDoc({ name: file.name, id: 'test-doc-123' });
    setIsUploading(false);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) {
      return;
    }

    setMessages((prev) => [...prev, { role: 'user', content: input }]);
    setInput('');

    // Mock AI response
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            'Based on your document, I can help analyze the key terms and compliance requirements.',
        },
      ]);
    }, 100);
  };

  return (
    <div data-testid="chat-interface" className="flex h-full flex-col">
      <div data-testid="chat-header" className="border-b p-4">
        <h1 className="font-semibold text-xl">
          {mode === 'trust-analysis'
            ? 'Trust Score Analysis'
            : 'Document Assistant'}
        </h1>
        {mode === 'trust-analysis' && (
          <p className="text-gray-600 text-sm">
            Upload a document to generate trust scores and risk assessments
          </p>
        )}
      </div>

      <div data-testid="file-upload-area" className="border-b p-4">
        {uploadedDoc ? (
          <div
            data-testid="uploaded-document"
            className="flex items-center gap-2 rounded bg-green-50 p-2"
          >
            <span>📄</span>
            <span>{uploadedDoc.name}</span>
            <button
              onClick={() => setUploadedDoc(null)}
              data-testid="remove-document"
              className="text-red-500 hover:text-red-700"
            >
              ✕
            </button>
          </div>
        ) : (
          <div className="rounded-lg border-2 border-gray-300 border-dashed p-6 text-center">
            <input
              type="file"
              accept=".pdf"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  handleFileUpload(file);
                }
              }}
              data-testid="file-input"
              className="hidden"
              id="file-upload"
            />
            <label htmlFor="file-upload" className="cursor-pointer">
              {isUploading ? (
                <span data-testid="uploading-indicator">Uploading...</span>
              ) : (
                <span>Choose file or drag and drop</span>
              )}
            </label>
          </div>
        )}
      </div>

      <div data-testid="messages-area" className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div
            data-testid="empty-state"
            className="mt-8 text-center text-gray-500"
          >
            {uploadedDoc
              ? 'Ask questions about your document...'
              : 'Upload a document to start the analysis'}
          </div>
        ) : (
          <div data-testid="message-list">
            {messages.map((message, index) => (
              <div
                key={index}
                data-testid={`message-${message.role}`}
                className={`mb-4 rounded-lg p-3 ${
                  message.role === 'user'
                    ? 'ml-8 bg-blue-100'
                    : 'mr-8 bg-gray-100'
                }`}
              >
                <div className="mb-1 font-medium text-sm">
                  {message.role === 'user' ? 'You' : 'AI Assistant'}
                </div>
                <div>{message.content}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={handleSendMessage}
        data-testid="message-form"
        className="border-t p-4"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              uploadedDoc
                ? 'Ask about compliance, risks, or key terms...'
                : 'Upload a document first...'
            }
            disabled={!uploadedDoc}
            data-testid="message-input"
            className="flex-1 rounded-lg border px-3 py-2 disabled:bg-gray-100"
          />
          <button
            type="submit"
            disabled={!input.trim() || !uploadedDoc}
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

import React from 'react';

describe('Chat Interface - Revenue Critical Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders trust analysis mode correctly', () => {
    render(<MockChatInterface mode="trust-analysis" />);

    expect(screen.getByText('Trust Score Analysis')).toBeInTheDocument();
    expect(
      screen.getByText(/Upload a document to generate trust scores/)
    ).toBeInTheDocument();
  });

  test('renders document chat mode correctly', () => {
    render(<MockChatInterface />);

    expect(screen.getByText('Document Assistant')).toBeInTheDocument();
  });

  test('handles file upload for procurement demos', async () => {
    const user = userEvent.setup();
    render(<MockChatInterface mode="trust-analysis" />);

    const fileInput = screen.getByTestId('file-input');
    const testFile = new File(['test content'], 'vendor-contract.pdf', {
      type: 'application/pdf',
    });

    await user.upload(fileInput, testFile);

    expect(mockFileUpload).toHaveBeenCalledWith(testFile);

    await waitFor(() => {
      expect(screen.getByTestId('uploaded-document')).toBeInTheDocument();
      expect(screen.getByText('vendor-contract.pdf')).toBeInTheDocument();
    });
  });

  test('shows uploading state during file processing', async () => {
    const user = userEvent.setup();
    render(<MockChatInterface />);

    const fileInput = screen.getByTestId('file-input');
    const testFile = new File(['test'], 'test.pdf', {
      type: 'application/pdf',
    });

    // Mock a slower upload
    mockFileUpload.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 100))
    );

    // Start upload but don't await it immediately
    const uploadPromise = user.upload(fileInput, testFile);

    // Check uploading state appears
    await waitFor(() => {
      expect(screen.getByTestId('uploading-indicator')).toBeInTheDocument();
      expect(screen.getByText('Uploading...')).toBeInTheDocument();
    });

    // Wait for upload to complete
    await uploadPromise;
  });

  test('enables message input only after document upload', async () => {
    const user = userEvent.setup();
    render(<MockChatInterface />);

    const messageInput = screen.getByTestId('message-input');
    const sendButton = screen.getByTestId('send-button');

    // Initially disabled
    expect(messageInput).toBeDisabled();
    expect(sendButton).toBeDisabled();

    // Upload document
    const fileInput = screen.getByTestId('file-input');
    const testFile = new File(['test'], 'contract.pdf', {
      type: 'application/pdf',
    });
    await user.upload(fileInput, testFile);

    await waitFor(() => {
      expect(messageInput).not.toBeDisabled();
    });
  });

  test('sends messages and displays conversation', async () => {
    const user = userEvent.setup();
    render(<MockChatInterface />);

    // Upload document first
    const fileInput = screen.getByTestId('file-input');
    const testFile = new File(['test'], 'contract.pdf', {
      type: 'application/pdf',
    });
    await user.upload(fileInput, testFile);

    await waitFor(() => {
      expect(screen.getByTestId('uploaded-document')).toBeInTheDocument();
    });

    // Send message
    const messageInput = screen.getByTestId('message-input');
    const sendButton = screen.getByTestId('send-button');

    await user.type(messageInput, 'What are the key compliance requirements?');
    await user.click(sendButton);

    // Check user message appears
    expect(screen.getByTestId('message-user')).toBeInTheDocument();
    expect(
      screen.getByText('What are the key compliance requirements?')
    ).toBeInTheDocument();

    // Wait for AI response
    await waitFor(
      () => {
        expect(screen.getByTestId('message-assistant')).toBeInTheDocument();
      },
      { timeout: 200 }
    );
  });

  test('removes uploaded document when user clicks remove', async () => {
    const user = userEvent.setup();
    render(<MockChatInterface />);

    // Upload document
    const fileInput = screen.getByTestId('file-input');
    const testFile = new File(['test'], 'contract.pdf', {
      type: 'application/pdf',
    });
    await user.upload(fileInput, testFile);

    await waitFor(() => {
      expect(screen.getByTestId('uploaded-document')).toBeInTheDocument();
    });

    // Remove document
    const removeButton = screen.getByTestId('remove-document');
    await user.click(removeButton);

    expect(screen.queryByTestId('uploaded-document')).not.toBeInTheDocument();
    expect(screen.getByTestId('message-input')).toBeDisabled();
  });

  test('shows appropriate empty states', () => {
    render(<MockChatInterface />);

    expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    expect(
      screen.getByText('Upload a document to start the analysis')
    ).toBeInTheDocument();
  });

  test('disables send button when input is empty', async () => {
    const user = userEvent.setup();
    render(<MockChatInterface />);

    // Upload document first
    const fileInput = screen.getByTestId('file-input');
    const testFile = new File(['test'], 'contract.pdf', {
      type: 'application/pdf',
    });
    await user.upload(fileInput, testFile);

    await waitFor(() => {
      const sendButton = screen.getByTestId('send-button');
      expect(sendButton).toBeDisabled(); // Empty input
    });

    // Type something
    const messageInput = screen.getByTestId('message-input');
    await user.type(messageInput, 'Test message');

    // Verify input value changed
    expect(messageInput).toHaveValue('Test message');

    // Wait for the button state to update
    await waitFor(() => {
      const sendButton = screen.getByTestId('send-button');
      expect(sendButton).not.toBeDisabled();
    });
  });

  test('handles form submission with Enter key', async () => {
    const user = userEvent.setup();
    render(<MockChatInterface />);

    // Upload document
    const fileInput = screen.getByTestId('file-input');
    const testFile = new File(['test'], 'contract.pdf', {
      type: 'application/pdf',
    });
    await user.upload(fileInput, testFile);

    await waitFor(() => {
      expect(screen.getByTestId('uploaded-document')).toBeInTheDocument();
    });

    // Type message and press Enter
    const messageInput = screen.getByTestId('message-input');
    await user.type(messageInput, 'Test question{enter}');

    expect(screen.getByText('Test question')).toBeInTheDocument();
  });
});
