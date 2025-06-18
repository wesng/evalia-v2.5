import { render, screen, fireEvent } from '@testing-library/react';
import { expect, test, describe, vi } from 'vitest';
import TrustUploadPage from '@/app/(authenticated)/trust-upload/page';

// Mock the router
const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

describe('TrustUploadPage - MVP Critical', () => {
  test('renders main heading and description', () => {
    render(<TrustUploadPage />);
    
    expect(screen.getByText('Intelligent Document Analysis')).toBeInTheDocument();
    expect(screen.getByText(/Upload vendor documents and leverage AI-powered analysis/)).toBeInTheDocument();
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
    
    const startAnalysisButton = screen.getByRole('button', { name: /Start Analysis/ });
    fireEvent.click(startAnalysisButton);
    
    expect(mockPush).toHaveBeenCalledWith('/chat');
  });

  test('navigates to trust analysis mode when trust score clicked', () => {
    render(<TrustUploadPage />);
    
    const trustReportButton = screen.getByRole('button', { name: /Generate Trust Report/ });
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