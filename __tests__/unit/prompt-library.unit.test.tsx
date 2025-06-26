'use client';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { SimplePromptLibrary } from '../../apps/app/app/(authenticated)/components/prompt-library/simple-prompt-library';

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock fetch API
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Sample prompt data for testing
const samplePrompts = [
  {
    id: '1',
    title: 'Privacy Compliance Check',
    description:
      'Analyze privacy policy compliance with GDPR and CCPA standards',
    content:
      'Please review this document and identify any privacy compliance issues with GDPR and CCPA requirements.',
    category: 'PRIVACY_POLICY',
    scope: 'EVALIA' as const,
    tags: ['privacy', 'gdpr', 'ccpa'],
    usageCount: 15,
    createdAt: '2024-01-15T10:00:00Z',
    updatedAt: '2024-01-15T10:00:00Z',
    lastUsedAt: '2024-01-20T14:30:00Z',
  },
  {
    id: '2',
    title: 'DPA Risk Assessment',
    description: 'Evaluate data processing agreement for security risks',
    content:
      'Examine this DPA for potential security vulnerabilities and compliance gaps.',
    category: 'DPA',
    scope: 'COMPANY' as const,
    tags: ['dpa', 'security', 'risk'],
    usageCount: 8,
    createdAt: '2024-01-10T09:00:00Z',
    updatedAt: '2024-01-18T11:15:00Z',
    lastUsedAt: '2024-01-18T11:15:00Z',
  },
  {
    id: '3',
    title: 'Contract Terms Review',
    description: 'Standard contract terms analysis for procurement',
    content:
      'Review this contract for unfavorable terms and compliance requirements.',
    category: 'CONTRACT_REVIEW',
    scope: 'PERSONAL' as const,
    tags: ['contract', 'terms', 'procurement'],
    usageCount: 23,
    createdAt: '2024-01-05T16:20:00Z',
    updatedAt: '2024-01-19T13:45:00Z',
    lastUsedAt: '2024-01-19T13:45:00Z',
  },
];

describe('SimplePromptLibrary - @critical Enterprise Component', () => {
  const mockOnPromptSelect = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ prompts: samplePrompts }),
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  test('renders prompt library button with library icon', () => {
    render(<SimplePromptLibrary onPromptSelect={mockOnPromptSelect} />);

    const button = screen.getByRole('button', { name: /open prompt library/i });
    expect(button).toBeInTheDocument();

    const icon = button.querySelector('svg');
    expect(icon).toBeInTheDocument();
  });

  test('opens dropdown when button is clicked', async () => {
    const user = userEvent.setup();
    render(<SimplePromptLibrary onPromptSelect={mockOnPromptSelect} />);

    const button = screen.getByRole('button', { name: /open prompt library/i });
    await user.click(button);

    await waitFor(() => {
      expect(screen.getByText('Prompt Library')).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText(/search prompts/i)
      ).toBeInTheDocument();
    });
  });

  test('fetches and displays prompts when dropdown opens', async () => {
    const user = userEvent.setup();
    render(<SimplePromptLibrary onPromptSelect={mockOnPromptSelect} />);

    const button = screen.getByRole('button', { name: /open prompt library/i });
    await user.click(button);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/prompt-library'),
        expect.objectContaining({
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        })
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Privacy Compliance Check')).toBeInTheDocument();
      expect(screen.getByText('DPA Risk Assessment')).toBeInTheDocument();
      expect(screen.getByText('Contract Terms Review')).toBeInTheDocument();
    });
  });

  test('handles prompt selection and calls onPromptSelect', async () => {
    const user = userEvent.setup();
    render(<SimplePromptLibrary onPromptSelect={mockOnPromptSelect} />);

    const button = screen.getByRole('button', { name: /open prompt library/i });
    await user.click(button);

    await waitFor(() => {
      expect(screen.getByText('Privacy Compliance Check')).toBeInTheDocument();
    });

    const promptButton = screen
      .getByText('Privacy Compliance Check')
      .closest('button');
    expect(promptButton).toBeInTheDocument();

    if (promptButton) {
      await user.click(promptButton);
    }

    await waitFor(() => {
      expect(mockOnPromptSelect).toHaveBeenCalledWith(
        'Please review this document and identify any privacy compliance issues with GDPR and CCPA requirements.'
      );
    });

    expect(toast.success).toHaveBeenCalledWith(
      '"Privacy Compliance Check" added to your message'
    );
  });

  test('filters prompts by search query', async () => {
    const user = userEvent.setup();
    render(<SimplePromptLibrary onPromptSelect={mockOnPromptSelect} />);

    const button = screen.getByRole('button', { name: /open prompt library/i });
    await user.click(button);

    await waitFor(() => {
      expect(screen.getByText('Privacy Compliance Check')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/search prompts/i);
    await user.type(searchInput, 'privacy');

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('search=privacy'),
        expect.anything()
      );
    });
  });

  test('handles API errors gracefully', async () => {
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const user = userEvent.setup();
    render(<SimplePromptLibrary onPromptSelect={mockOnPromptSelect} />);

    const button = screen.getByRole('button', { name: /open prompt library/i });
    await user.click(button);

    await waitFor(() => {
      expect(screen.getByText('Failed to load prompts')).toBeInTheDocument();
      expect(screen.getByText('Try Again')).toBeInTheDocument();
    });
  });

  test('shows loading state while fetching prompts', async () => {
    mockFetch.mockImplementationOnce(
      () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                ok: true,
                json: async () => ({ prompts: samplePrompts }),
              }),
            100
          )
        )
    );

    const user = userEvent.setup();
    render(<SimplePromptLibrary onPromptSelect={mockOnPromptSelect} />);

    const button = screen.getByRole('button', { name: /open prompt library/i });
    await user.click(button);

    expect(screen.getByText('Loading prompts...')).toBeInTheDocument();

    await waitFor(
      () => {
        expect(
          screen.getByText('Privacy Compliance Check')
        ).toBeInTheDocument();
      },
      { timeout: 200 }
    );
  });

  test('handles disabled state', () => {
    render(
      <SimplePromptLibrary
        onPromptSelect={mockOnPromptSelect}
        disabled={true}
      />
    );

    const button = screen.getByRole('button', { name: /open prompt library/i });
    expect(button).toBeDisabled();
  });

  test('maintains accessibility standards', async () => {
    const _user = userEvent.setup();
    render(<SimplePromptLibrary onPromptSelect={mockOnPromptSelect} />);

    const button = screen.getByRole('button', { name: /open prompt library/i });

    expect(button).toHaveAttribute('aria-label', 'Open prompt library');

    button.focus();
    expect(button).toHaveFocus();

    fireEvent.keyDown(button, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByText('Prompt Library')).toBeInTheDocument();
    });
  });

  test('displays prompt metadata correctly', async () => {
    const user = userEvent.setup();
    render(<SimplePromptLibrary onPromptSelect={mockOnPromptSelect} />);

    const button = screen.getByRole('button', { name: /open prompt library/i });
    await user.click(button);

    await waitFor(() => {
      expect(screen.getByText('Evalia')).toBeInTheDocument();
      expect(screen.getByText('Company')).toBeInTheDocument();
      expect(screen.getByText('Personal')).toBeInTheDocument();

      expect(screen.getByText('15')).toBeInTheDocument();
      expect(screen.getByText('23')).toBeInTheDocument();

      expect(screen.getByText('privacy')).toBeInTheDocument();
      expect(screen.getByText('dpa')).toBeInTheDocument();
      expect(screen.getByText('contract')).toBeInTheDocument();
    });
  });
});
