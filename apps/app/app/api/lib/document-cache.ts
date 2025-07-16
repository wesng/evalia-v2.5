/**
 * Document Cache Utilities
 * Eliminates expensive PDF re-processing by caching parsed content
 */

import { database } from '@repo/database';
import type { AuthContext } from './auth-utils';

export interface DocumentCacheEntry {
  id: string;
  documentId: string;
  fileName: string;
  documentUrl: string;
  parsedText: string;
  pages: number;
  characters: number;
  parseSource: string;
  parseTimestamp: Date;
  accessCount: number;
  lastAccessedAt: Date;
  // OCR-specific fields (optional for backward compatibility)
  ocrText?: string;
  ocrConfidence?: number;
  ocrBoundingBoxes?: string; // JSON stringified BoundingBox[]
  ocrProcessingTimeMs?: number;
  ocrCost?: number;
}

export interface CacheableDocument {
  documentId: string;
  fileName: string;
  documentUrl: string;
  parsedText: string;
  pages: number;
  characters: number;
  parseSource: string;
  // OCR-specific fields (optional)
  ocrText?: string;
  ocrConfidence?: number;
  ocrBoundingBoxes?: string; // JSON stringified BoundingBox[]
  ocrProcessingTimeMs?: number;
  ocrCost?: number;
}

/**
 * Store parsed document content in cache
 */
export async function cacheDocumentContent(
  document: CacheableDocument,
  authContext: AuthContext
): Promise<DocumentCacheEntry | null> {
  try {
    const cachedDocument = await database.documentCache.upsert({
      where: {
        documentId: document.documentId,
      },
      create: {
        documentId: document.documentId,
        organizationId: authContext.orgId,
        fileName: document.fileName,
        documentUrl: document.documentUrl,
        parsedText: document.parsedText,
        pages: document.pages,
        characters: document.characters,
        parseSource: document.parseSource,
        parseTimestamp: new Date(),
        accessCount: 0,
        lastAccessedAt: new Date(),
        // OCR fields
        ocrText: document.ocrText,
        ocrConfidence: document.ocrConfidence,
        ocrBoundingBoxes: document.ocrBoundingBoxes,
        ocrProcessingTimeMs: document.ocrProcessingTimeMs,
        ocrCost: document.ocrCost,
      },
      update: {
        // Update content if document was re-processed
        parsedText: document.parsedText,
        pages: document.pages,
        characters: document.characters,
        parseSource: document.parseSource,
        parseTimestamp: new Date(),
        // Update OCR fields
        ocrText: document.ocrText,
        ocrConfidence: document.ocrConfidence,
        ocrBoundingBoxes: document.ocrBoundingBoxes,
        ocrProcessingTimeMs: document.ocrProcessingTimeMs,
        ocrCost: document.ocrCost,
        // Preserve access analytics
        lastAccessedAt: new Date(),
      },
    });

    return cachedDocument;
  } catch (_error) {
    return null;
  }
}

/**
 * Retrieve cached document content
 */
export async function getCachedDocumentContent(
  documentId: string,
  authContext: AuthContext
): Promise<DocumentCacheEntry | null> {
  try {
    const cachedDocument = await database.documentCache.findFirst({
      where: {
        documentId,
        organizationId: authContext.orgId, // Security: org-scoped lookup
      },
    });

    if (!cachedDocument) {
      return null;
    }

    // Update access analytics
    await database.documentCache.update({
      where: { id: cachedDocument.id },
      data: {
        accessCount: { increment: 1 },
        lastAccessedAt: new Date(),
      },
    });

    return cachedDocument;
  } catch (_error) {
    return null;
  }
}

/**
 * Invalidate cached document (when document is updated/reprocessed)
 */
export async function invalidateDocumentCache(
  documentId: string,
  authContext: AuthContext
): Promise<boolean> {
  try {
    const result = await database.documentCache.deleteMany({
      where: {
        documentId,
        organizationId: authContext.orgId, // Security: org-scoped deletion
      },
    });

    return result.count > 0;
  } catch (_error) {
    return false;
  }
}

/**
 * Get cache statistics for monitoring and analytics
 */
export async function getCacheStatistics(authContext: AuthContext): Promise<{
  totalDocuments: number;
  totalCacheHits: number;
  avgAccessCount: number;
  oldestCache: Date | null;
  newestCache: Date | null;
}> {
  try {
    const stats = await database.documentCache.aggregate({
      where: {
        organizationId: authContext.orgId,
      },
      _count: { id: true },
      _sum: { accessCount: true },
      _avg: { accessCount: true },
      _min: { createdAt: true },
      _max: { createdAt: true },
    });

    return {
      totalDocuments: stats._count.id || 0,
      totalCacheHits: stats._sum.accessCount || 0,
      avgAccessCount: stats._avg.accessCount || 0,
      oldestCache: stats._min.createdAt,
      newestCache: stats._max.createdAt,
    };
  } catch (_error) {
    return {
      totalDocuments: 0,
      totalCacheHits: 0,
      avgAccessCount: 0,
      oldestCache: null,
      newestCache: null,
    };
  }
}
