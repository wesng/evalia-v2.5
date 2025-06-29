import { fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import TrustUploadPage from '../../apps/app/app/(authenticated)/trust-upload/page.tsx';

// Mock router functions for testing navigation
const mockPush = vi.fn();
const mockRouter = {
  push: mockPush,
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
};

// Override the global Next.js navigation mock for this test suite
vi.mock('next/navigation', async () => {
  return {
    useRouter: () => mockRouter,
    usePathname: () => '/trust-upload',
    useSearchParams: () => new URLSearchParams(),
    useParams: () => ({}),
    redirect: vi.fn(),
    notFound: vi.fn(),
  };
});

// Mock Next.js App Router Context Provider
const AppRouterContextProviderMock = ({
  children,
}: { children: React.ReactNode }) => {
  return <div data-testid="app-router-provider">{children}</div>;
};

vi.mock('next/dist/shared/lib/app-router-context.shared-runtime', () => ({
  AppRouterContext: {
    Provider: AppRouterContextProviderMock,
  },
}));

describe('TrustUploadPage - MVP Critical', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders main heading and description', () => {
    render(<TrustUploadPage />);

    expect(
      screen.getByText('Intelligent Document Analysis')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Upload vendor documents and leverage AI-powered analysis/
      )
    ).toBeInTheDocument();
  });

  test('displays AI Document Assistant as recommended option', () => {
    render(<TrustUploadPage />);

    expect(screen.getByText('AI Document Assistant')).toBeInTheDocument();
    expect(screen.getByText('Recommended')).toBeInTheDocument();
  });

  test('shows specialized tools section', () => {
    render(<TrustUploadPage />);

    expect(screen.getByText('Trust Score Analysis')).toBeInTheDocument();
    expect(screen.getByText('Generate Trust Report')).toBeInTheDocument();
  });

  test('navigates to unified interface when primary button clicked', () => {
    render(<TrustUploadPage />);

    const startAnalysisButton = screen.getByRole('button', {
      name: /Start Analysis/,
    });
    fireEvent.click(startAnalysisButton);

    expect(mockPush).toHaveBeenCalledWith('/chat');
  });

  test('navigates to trust analysis mode when trust score clicked', () => {
    render(<TrustUploadPage />);

    const trustReportButton = screen.getByRole('button', {
      name: /Generate Trust Report/,
    });
    fireEvent.click(trustReportButton);

    expect(mockPush).toHaveBeenCalledWith('/chat?mode=trust-analysis');
  });

  test('displays compliance and security features', () => {
    render(<TrustUploadPage />);

    expect(screen.getByText('GDPR Compliant')).toBeInTheDocument();
    expect(screen.getByText('Lightning Fast')).toBeInTheDocument();
    expect(screen.getByText('Multi-Format Support')).toBeInTheDocument();
  });
});
