/**
 * Tests for citation extraction and validation utilities
 */

import { describe, expect, test } from 'vitest';
import {
  extractCitationsFromResponse,
  processCitationsInResponse,
  validateCitations,
} from '../citation-utils';

describe('Citation Utils', () => {
  const mockPageContents = [
    {
      pageNumber: 1,
      text: 'This contract covers payment terms and liability limits.',
    },
    {
      pageNumber: 2,
      text: 'The vendor shall provide services according to SOW.',
    },
    {
      pageNumber: 3,
      text: 'Payment is due within 30 days of invoice receipt. Net terms apply.',
    },
  ];

  const mockAuthContext = {
    user: {
      id: 'test-user',
      email: 'test@example.com',
      fullName: 'Test User',
      imageUrl: null,
      organizationId: 'test-org',
    },
    orgId: 'test-org',
    correlationId: 'test-correlation',
    requestId: 'test-request',
  };

  describe('extractCitationsFromResponse', () => {
    test('extracts single page citation', () => {
      const response =
        'Payment terms are Net 30 days. CITATIONS: {"citations": [{"id": "1", "claim": "Payment terms are Net 30 days", "pageNumber": 3, "textSnippet": "Payment is due within 30 days", "confidence": "high"}]}';
      const result = extractCitationsFromResponse(response);

      expect(result.citations).toHaveLength(1);
      expect(result.citations[0].claim).toBe('Payment terms are Net 30 days');
      expect(result.citations[0].pageNumber).toBe(3);
    });

    test('extracts multiple citations', () => {
      const response =
        'Multiple claims here. CITATIONS: {"citations": [{"id": "1", "claim": "Payment terms", "pageNumber": 3, "textSnippet": "Payment text", "confidence": "high"}, {"id": "2", "claim": "Liability limits", "pageNumber": 1, "textSnippet": "Liability text", "confidence": "high"}]}';
      const result = extractCitationsFromResponse(response);

      expect(result.citations).toHaveLength(2);
      expect(result.citations[0].pageNumber).toBe(3);
      expect(result.citations[1].pageNumber).toBe(1);
    });

    test('handles no citations gracefully', () => {
      const response = 'This document contains general information.';
      const result = extractCitationsFromResponse(response);

      expect(result.citations).toHaveLength(0);
    });
  });

  describe('validateCitations', () => {
    test('validates correct page references', () => {
      const citations = [
        {
          id: 'test-1',
          claim: 'Payment terms are Net 30 days',
          pageNumber: 3,
          textSnippet: 'Payment is due within 30 days',
          confidence: 'medium' as const,
        },
      ];

      const validated = validateCitations(
        citations,
        mockPageContents,
        mockAuthContext
      );

      expect(validated.validCitations).toHaveLength(1);
      expect(validated.validCitations[0].confidence).toBe('medium');
      expect(validated.validCitations[0].textSnippet).toContain(
        'Payment is due within 30 days'
      );
    });

    test('flags invalid page numbers', () => {
      const citations = [
        {
          id: 'test-1',
          claim: 'Invalid reference',
          pageNumber: 99,
          textSnippet: 'Non-existent text',
          confidence: 'medium' as const,
        },
      ];

      const validated = validateCitations(
        citations,
        mockPageContents,
        mockAuthContext
      );

      expect(validated.validCitations).toHaveLength(0);
      expect(validated.invalidCitations).toHaveLength(1);
      expect(validated.invalidCitations[0].error).toContain(
        'Page 99 does not exist'
      );
    });
  });

  describe('processCitationsInResponse', () => {
    test('processes complete citation workflow', async () => {
      const response =
        'Payment terms are Net 30 days. CITATIONS: {"citations": [{"id": "1", "claim": "Payment terms are Net 30 days", "pageNumber": 3, "textSnippet": "Payment is due within 30 days", "confidence": "high"}, {"id": "2", "claim": "Cash flow info", "pageNumber": 1, "textSnippet": "payment terms", "confidence": "high"}]}';

      const result = await processCitationsInResponse(
        response,
        mockPageContents,
        3,
        'test-correlation',
        'test-doc'
      );

      expect(result.citations).toHaveLength(2);
      expect(result.cleanedResponse).toBe('Payment terms are Net 30 days.');
      expect(result.citations[0].confidence).toBe('high');
    });
  });
});
