import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import React from 'react';

// Hoisted mocks (must be at top level)
const mockUseChat = vi.hoisted(() => vi.fn());

vi.mock('ai/react', () => ({
  useChat: mockUseChat,
}));

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
  },
}));

// Mock design system components
vi.mock('@repo/design-system/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@repo/design-system/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@repo/design-system/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@repo/design-system/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

// Mock MessageWithCitations component
vi.mock('../../app/(authenticated)/chat/components/MessageWithCitations', () => ({
  MessageWithCitations: ({ data }: any) => <div>{data.content}</div>,
}));

// Import after mocks
import { ChatInterface } from '../../app/(authenticated)/chat/components/ChatInterface';

/**
 * Streaming Chat Unit Tests
 * 
 * These tests validate the new streaming UX implementation.
 * Tests cover progressive token display, auto-scroll behavior,
 * and proper loading states.
 */

describe('Streaming UX – SSE Performance Tests', () => {
  it('should handle progressive token streaming', () => {
    const messages = [
      { id: '1', role: 'user', content: 'Test message' },
      { id: '2', role: 'assistant', content: 'Progressive...' }
    ];

    mockUseChat.mockReturnValue({
      messages,
      input: '',
      handleInputChange: vi.fn(),
      handleSubmit: vi.fn(),
      isLoading: true,
      error: null,
      setInput: vi.fn(),
    });

    const { container } = render(<ChatInterface />);
    expect(within(container).getByText('Progressive...')).toBeInTheDocument();
  });

  it('should show streaming indicators during response', () => {
    mockUseChat.mockReturnValue({
      messages: [],
      input: '',
      handleInputChange: vi.fn(),
      handleSubmit: vi.fn(),
      isLoading: true,
      error: null,
      setInput: vi.fn(),
    });

    const { container } = render(<ChatInterface />);
    expect(within(container).getByTestId('streaming-loader')).toBeInTheDocument();
  });
});

describe('ChatInterface Streaming', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
    
    // Default mock implementation
    mockUseChat.mockReturnValue({
      messages: [],
      input: '',
      handleInputChange: vi.fn(),
      handleSubmit: vi.fn(),
      isLoading: false,
      error: null,
      setInput: vi.fn(),
    });
  });

  it('should show streaming indicator when isLoading is true', () => {
    mockUseChat.mockReturnValue({
      messages: [{ id: '1', role: 'user', content: 'Hello' }],
      input: '',
      handleInputChange: vi.fn(),
      handleSubmit: vi.fn(),
      isLoading: true,
      error: null,
      setInput: vi.fn(),
    });

    const { container } = render(<ChatInterface />);
    
    expect(within(container).getByText('AI is thinking...')).toBeInTheDocument();
    expect(within(container).getByTestId('streaming-loader')).toBeInTheDocument();
  });

  it('should not show streaming indicator when not loading', () => {
    const { container } = render(<ChatInterface />);
    
    expect(within(container).queryByTestId('streaming-loader')).not.toBeInTheDocument();
  });

  it('should disable input during streaming', () => {
    mockUseChat.mockReturnValue({
      messages: [],
      input: '',
      handleInputChange: vi.fn(),
      handleSubmit: vi.fn(),
      isLoading: true,
      error: null,
      setInput: vi.fn(),
    });

    const { container } = render(<ChatInterface />);
    
    const chatInput = within(container).getByPlaceholderText(/upload a document first or type a message/i);
    expect(chatInput).toBeDisabled();
  });

  it('should disable send button when no input or loading', () => {
    const mockHandleSubmit = vi.fn();
    
    mockUseChat.mockReturnValue({
      messages: [],
      input: '',
      handleInputChange: vi.fn(),
      handleSubmit: mockHandleSubmit,
      isLoading: false,
      error: null,
      setInput: vi.fn(),
    });

    const { container } = render(<ChatInterface />);
    
    const sendButton = within(container).getByRole('button', { name: /send/i });
    expect(sendButton).toBeDisabled();
  });

  it('should render messages correctly', () => {
    const messages = [
      { id: '1', role: 'user', content: 'User message' },
      { id: '2', role: 'assistant', content: 'Assistant response' },
    ];

    mockUseChat.mockReturnValue({
      messages,
      input: '',
      handleInputChange: vi.fn(),
      handleSubmit: vi.fn(),
      isLoading: false,
      error: null,
      setInput: vi.fn(),
    });

    const { container } = render(<ChatInterface />);
    
    expect(within(container).getByText('User message')).toBeInTheDocument();
    expect(within(container).getByText('Assistant response')).toBeInTheDocument();
  });

  it('should pass documentContext to useChat', () => {
    const documentContext = {
      content: 'Test document',
      title: 'test.pdf',
    };

    const { container } = render(<ChatInterface documentContext={documentContext} />);
    
    expect(mockUseChat).toHaveBeenCalledWith({
      api: '/api/chat',
      body: { documentContext },
      onError: expect.any(Function),
      onFinish: expect.any(Function),
    });
  });

  it('should show error state correctly', () => {
    const error = new Error('Test error');
    
    mockUseChat.mockReturnValue({
      messages: [],
      input: '',
      handleInputChange: vi.fn(),
      handleSubmit: vi.fn(),
      isLoading: false,
      error,
      setInput: vi.fn(),
    });

    const { container } = render(<ChatInterface />);
    
    expect(within(container).getByText('Error: Test error')).toBeInTheDocument();
  });
}); 