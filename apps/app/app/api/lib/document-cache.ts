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
}

export interface CacheableDocument {
  documentId: string;
  fileName: string;
  documentUrl: string;
  parsedText: string;
  pages: number;
  characters: number;
  parseSource: string;
}

/**
 * Store parsed document content in cache
 */
export async function cacheDocumentContent(
  document: CacheableDocument,
  authContext: AuthContext
): Promise<DocumentCacheEntry | null> {
  try {
    console.log('[DocumentCache] Storing document cache', {
      correlationId: authContext.correlationId,
      documentId: document.documentId,
      fileName: document.fileName,
      characters: document.characters,
      organizationId: authContext.orgId,
    });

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
      },
      update: {
        // Update content if document was re-processed
        parsedText: document.parsedText,
        pages: document.pages,
        characters: document.characters,
        parseSource: document.parseSource,
        parseTimestamp: new Date(),
        // Preserve access analytics
        lastAccessedAt: new Date(),
      },
    });

    console.log('[DocumentCache] Document cached successfully', {
      correlationId: authContext.correlationId,
      cacheId: cachedDocument.id,
      documentId: document.documentId,
    });

    return cachedDocument;

  } catch (error) {
    console.error('[DocumentCache] Failed to cache document', error, {
      correlationId: authContext.correlationId,
      documentId: document.documentId,
      organizationId: authContext.orgId,
    });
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
    console.log('[DocumentCache] Looking up cached document', {
      correlationId: authContext.correlationId,
      documentId,
      organizationId: authContext.orgId,
    });

    const cachedDocument = await database.documentCache.findFirst({
      where: {
        documentId,
        organizationId: authContext.orgId, // Security: org-scoped lookup
      },
    });

    if (!cachedDocument) {
      console.log('[DocumentCache] Cache miss - document not found', {
        correlationId: authContext.correlationId,
        documentId,
        organizationId: authContext.orgId,
      });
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

    console.log('[DocumentCache] Cache hit - returning cached content', {
      correlationId: authContext.correlationId,
      cacheId: cachedDocument.id,
      documentId,
      fileName: cachedDocument.fileName,
      characters: cachedDocument.characters,
      accessCount: cachedDocument.accessCount + 1,
    });

    return cachedDocument;

  } catch (error) {
    console.error('[DocumentCache] Failed to retrieve cached document', error, {
      correlationId: authContext.correlationId,
      documentId,
      organizationId: authContext.orgId,
    });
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
    console.log('[DocumentCache] Invalidating cache', {
      correlationId: authContext.correlationId,
      documentId,
      organizationId: authContext.orgId,
    });

    const result = await database.documentCache.deleteMany({
      where: {
        documentId,
        organizationId: authContext.orgId, // Security: org-scoped deletion
      },
    });

    console.log('[DocumentCache] Cache invalidated', {
      correlationId: authContext.correlationId,
      documentId,
      deletedCount: result.count,
    });

    return result.count > 0;

  } catch (error) {
    console.error('[DocumentCache] Failed to invalidate cache', error, {
      correlationId: authContext.correlationId,
      documentId,
      organizationId: authContext.orgId,
    });
    return false;
  }
}

/**
 * Get cache statistics for monitoring and analytics
 */
export async function getCacheStatistics(
  authContext: AuthContext
): Promise<{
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

  } catch (error) {
    console.error('[DocumentCache] Failed to get cache statistics', error, {
      correlationId: authContext.correlationId,
      organizationId: authContext.orgId,
    });

    return {
      totalDocuments: 0,
      totalCacheHits: 0,
      avgAccessCount: 0,
      oldestCache: null,
      newestCache: null,
    };
  }
} 