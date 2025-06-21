import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { auth, currentUser } from '@repo/auth/server';
import { database } from '@repo/database';
import { createRateLimiter, slidingWindow } from '@repo/rate-limit';
import { secure } from '@repo/security';
import { apiConfig } from '../../config';

// Enterprise rate limiting for analytics queries
const analyticsRateLimiter = createRateLimiter({
  limiter: slidingWindow(20, '60 s'), // 20 requests per minute for analytics
  prefix: 'prompt-analytics-api',
});

// Input validation for analytics queries
const AnalyticsQuerySchema = z.object({
  timeframe: z.enum(['7d', '30d', '90d', '1y']).default('30d'),
  scope: z.enum(['PERSONAL', 'COMPANY', 'EVALIA', 'ALL']).default('ALL'),
  category: z.enum(['DPA', 'SOC2', 'TERMS_OF_SERVICE', 'PRIVACY_POLICY', 'COMPLIANCE', 'RISK_ASSESSMENT', 'CONTRACT_REVIEW', 'VENDOR_ASSESSMENT', 'SECURITY_AUDIT', 'GENERAL', 'ALL']).default('ALL'),
  metric: z.enum(['usage', 'creation', 'popular', 'trends']).default('usage'),
});

// Security audit logging
const logSecurityEvent = async (
  eventType: string,
  userId: string,
  organizationId: string,
  details: Record<string, any>,
  request: Request
) => {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown';
  const userAgent = request.headers.get('user-agent') || 'unknown';
  
  console.log(`[SECURITY_AUDIT] PROMPT_ANALYTICS:${eventType}`, {
    userId,
    organizationId,
    ipAddress: ip,
    userAgent,
    timestamp: new Date().toISOString(),
    details,
  });
  
  // Store in audit database for SOC2 compliance
  await database.userActivityLog.create({
    data: {
      userId,
      organizationId,
      action: `PROMPT_ANALYTICS_${eventType}`,
      resource: 'prompt_library_analytics',
      details,
      ipAddress: ip,
      userAgent,
      sessionId: request.headers.get('x-session-id') || undefined,
    },
  });
};

// Helper function to get date range
const getDateRange = (timeframe: string): Date => {
  const now = new Date();
  switch (timeframe) {
    case '7d':
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case '30d':
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case '90d':
      return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    case '1y':
      return new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    default:
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }
};

// GET /api/prompt-library/analytics - Get usage analytics and insights
export async function GET(request: NextRequest) {
  try {
    // Bot protection
    if (apiConfig.isProduction) {
      await secure(['CATEGORY:SEARCH_ENGINE', 'CATEGORY:MONITOR'], request);
    }

    // Authentication check (mandatory)
    const user = await currentUser();
    const { orgId } = await auth();

    if (!user || !orgId) {
      return NextResponse.json(
        { 
          error: 'Authentication required',
          code: 'AUTH_REQUIRED'
        },
        { status: 401 }
      );
    }

    // Rate limiting check
    if (apiConfig.enableRateLimiting) {
      const identifier = `user:${user.id}`;
      const rateLimitResult = await analyticsRateLimiter.limit(identifier);
      
      if (!rateLimitResult.success) {
        await logSecurityEvent(
          'RATE_LIMIT_EXCEEDED',
          user.id,
          orgId,
          { endpoint: 'GET /api/prompt-library/analytics' },
          request
        );
        
        return NextResponse.json(
          {
            error: 'Rate limit exceeded. Please wait before making another request.',
            type: 'rate_limit_exceeded',
            resetTime: new Date(rateLimitResult.reset).toISOString(),
          },
          { status: 429 }
        );
      }
    }

    // Parse and validate query parameters
    const searchParams = request.nextUrl.searchParams;
    const queryInput = {
      timeframe: searchParams.get('timeframe') || undefined,
      scope: searchParams.get('scope') || undefined,
      category: searchParams.get('category') || undefined,
      metric: searchParams.get('metric') || undefined,
    };

    const validatedQuery = AnalyticsQuerySchema.parse(queryInput);
    const startDate = getDateRange(validatedQuery.timeframe);

    // Build base where clause for multi-tenant isolation
    const baseWhereClause: any = {
      isActive: true,
      AND: [
        {
          OR: [
            { scope: 'EVALIA' }, // Everyone can see Evalia templates
            { scope: 'COMPANY', organizationId: orgId }, // Company prompts for user's org
            { scope: 'PERSONAL', userId: user.id, organizationId: orgId }, // User's personal prompts
          ],
        },
      ],
    };

    // Apply scope filter
    if (validatedQuery.scope !== 'ALL') {
      baseWhereClause.scope = validatedQuery.scope;
      
      // Additional security for personal scope
      if (validatedQuery.scope === 'PERSONAL') {
        baseWhereClause.userId = user.id;
      }
      
      // Additional security for company scope
      if (validatedQuery.scope === 'COMPANY') {
        baseWhereClause.organizationId = orgId;
      }
    }

    // Apply category filter
    if (validatedQuery.category !== 'ALL') {
      baseWhereClause.category = validatedQuery.category;
    }

    let analyticsData: any = {};

    // Generate analytics based on requested metric
    switch (validatedQuery.metric) {
             case 'usage':
         // Usage analytics - prompt usage over time
         const [usageLogs, accessiblePrompts] = await Promise.all([
           database.promptUsageLog.findMany({
             where: {
               organizationId: orgId,
               usedAt: { gte: startDate },
             },
             select: {
               promptId: true,
               usedAt: true,
             },
           }),
           database.promptLibrary.findMany({
             where: baseWhereClause,
             select: {
               id: true,
               title: true,
               category: true,
               scope: true,
             },
           }),
         ]);
         
         // Create a map of accessible prompts for quick lookup
         const accessiblePromptMap = new Map(
           accessiblePrompts.map(prompt => [prompt.id, prompt])
         );
         
         // Filter usage logs to only include accessible prompts
         const filteredUsageLogs = usageLogs.filter(log => 
           accessiblePromptMap.has(log.promptId)
         );

         // Group usage by day
         const usageByDay = filteredUsageLogs.reduce((acc, log) => {
           const day = log.usedAt.toISOString().split('T')[0];
           acc[day] = (acc[day] || 0) + 1;
           return acc;
         }, {} as Record<string, number>);

         // Top prompts by usage
         const promptUsageCounts = filteredUsageLogs.reduce((acc, log) => {
           const prompt = accessiblePromptMap.get(log.promptId);
           if (prompt) {
             const key = prompt.id;
             acc[key] = {
               ...prompt,
               usageCount: (acc[key]?.usageCount || 0) + 1,
             };
           }
           return acc;
         }, {} as Record<string, any>);

         const topPrompts = Object.values(promptUsageCounts)
           .sort((a: any, b: any) => b.usageCount - a.usageCount)
           .slice(0, 10);

         analyticsData = {
           totalUsage: filteredUsageLogs.length,
           usageByDay,
           topPrompts,
           uniquePromptsUsed: Object.keys(promptUsageCounts).length,
         };
         break;

      case 'creation':
        // Creation analytics - prompt creation over time
        const createdPrompts = await database.promptLibrary.findMany({
          where: {
            ...baseWhereClause,
            createdAt: { gte: startDate },
          },
          select: {
            id: true,
            title: true,
            category: true,
            scope: true,
            createdAt: true,
            createdBy: true,
          },
        });

        // Group creation by day
        const creationByDay = createdPrompts.reduce((acc, prompt) => {
          const day = prompt.createdAt.toISOString().split('T')[0];
          acc[day] = (acc[day] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        // Creation by category
        const creationByCategory = createdPrompts.reduce((acc, prompt) => {
          acc[prompt.category] = (acc[prompt.category] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        // Creation by scope
        const creationByScope = createdPrompts.reduce((acc, prompt) => {
          acc[prompt.scope] = (acc[prompt.scope] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        analyticsData = {
          totalCreated: createdPrompts.length,
          creationByDay,
          creationByCategory,
          creationByScope,
          recentPrompts: createdPrompts.slice(0, 5),
        };
        break;

      case 'popular':
        // Popular prompts analytics
        const popularPrompts = await database.promptLibrary.findMany({
          where: baseWhereClause,
          select: {
            id: true,
            title: true,
            description: true,
            category: true,
            scope: true,
            usageCount: true,
            lastUsedAt: true,
            createdAt: true,
          },
          orderBy: [
            { usageCount: 'desc' },
            { lastUsedAt: 'desc' },
          ],
          take: 20,
        });

        // Category popularity
        const categoryPopularity = popularPrompts.reduce((acc, prompt) => {
          acc[prompt.category] = (acc[prompt.category] || 0) + prompt.usageCount;
          return acc;
        }, {} as Record<string, number>);

        analyticsData = {
          popularPrompts,
          categoryPopularity,
          totalPrompts: popularPrompts.length,
          averageUsage: popularPrompts.reduce((sum, p) => sum + p.usageCount, 0) / popularPrompts.length,
        };
        break;

             case 'trends':
         // Trends analytics - usage trends and patterns
         const [trendUsageLogs, trendAccessiblePrompts] = await Promise.all([
           database.promptUsageLog.findMany({
             where: {
               organizationId: orgId,
               usedAt: { gte: startDate },
             },
             select: {
               promptId: true,
               usedAt: true,
             },
           }),
           database.promptLibrary.findMany({
             where: baseWhereClause,
             select: {
               id: true,
               category: true,
               scope: true,
             },
           }),
         ]);
         
         // Create a map of accessible prompts for trend analysis
         const trendPromptMap = new Map(
           trendAccessiblePrompts.map(prompt => [prompt.id, prompt])
         );
         
         // Filter usage logs to only include accessible prompts
         const filteredTrendLogs = trendUsageLogs.filter(log => 
           trendPromptMap.has(log.promptId)
         );

         // Weekly trends
         const weeklyTrends = filteredTrendLogs.reduce((acc, log) => {
           const week = new Date(log.usedAt);
           week.setDate(week.getDate() - week.getDay()); // Start of week
           const weekKey = week.toISOString().split('T')[0];
           acc[weekKey] = (acc[weekKey] || 0) + 1;
           return acc;
         }, {} as Record<string, number>);

         // Category trends
         const categoryTrends = filteredTrendLogs.reduce((acc, log) => {
           const prompt = trendPromptMap.get(log.promptId);
           if (prompt) {
             const category = prompt.category;
             acc[category] = (acc[category] || 0) + 1;
           }
           return acc;
         }, {} as Record<string, number>);

         // Growth rate calculation
         const totalDays = Math.ceil((new Date().getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
         const averageDailyUsage = filteredTrendLogs.length / totalDays;

         analyticsData = {
           weeklyTrends,
           categoryTrends,
           growthMetrics: {
             totalUsage: filteredTrendLogs.length,
             averageDailyUsage: Math.round(averageDailyUsage * 100) / 100,
             periodDays: totalDays,
           },
         };
         break;
    }

    // Security audit log
    await logSecurityEvent(
      'ANALYTICS_ACCESSED',
      user.id,
      orgId,
      {
        metric: validatedQuery.metric,
        timeframe: validatedQuery.timeframe,
        scope: validatedQuery.scope,
        category: validatedQuery.category,
        dataPoints: Object.keys(analyticsData).length,
      },
      request
    );

    return NextResponse.json({
      analytics: analyticsData,
      meta: {
        timeframe: validatedQuery.timeframe,
        scope: validatedQuery.scope,
        category: validatedQuery.category,
        metric: validatedQuery.metric,
        generatedAt: new Date().toISOString(),
        startDate: startDate.toISOString(),
      },
    });

  } catch (error) {
    console.error('[Prompt Analytics API] GET failed:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: 'Invalid query parameters',
          details: error.errors,
        },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message.includes('Rate limit')) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 