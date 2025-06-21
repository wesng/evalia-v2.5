import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { auth, currentUser } from '@repo/auth/server';
import { database, type PromptLibrary, PromptCategory, PromptScope } from '@repo/database';
import { createRateLimiter, slidingWindow } from '@repo/rate-limit';
import { secure } from '@repo/security';
import { apiConfig } from '../config';

// Enterprise rate limiting - 30 requests per minute for prompt library operations
const promptLibraryRateLimiter = createRateLimiter({
  limiter: slidingWindow(30, '60 s'),
  prefix: 'prompt-library-api',
});

// SOC2-compliant input validation schemas
const GetPromptsSchema = z.object({
  scope: z.enum(['PERSONAL', 'COMPANY', 'EVALIA']).optional(),
  category: z.enum(['DPA', 'SOC2', 'TERMS_OF_SERVICE', 'PRIVACY_POLICY', 'COMPLIANCE', 'RISK_ASSESSMENT', 'CONTRACT_REVIEW', 'VENDOR_ASSESSMENT', 'SECURITY_AUDIT', 'GENERAL']).optional(),
  search: z.string().max(100).optional(),
  limit: z.number().min(1).max(50).default(20),
  offset: z.number().min(0).default(0),
});

const CreatePromptSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(10).max(5000),
  category: z.enum(['DPA', 'SOC2', 'TERMS_OF_SERVICE', 'PRIVACY_POLICY', 'COMPLIANCE', 'RISK_ASSESSMENT', 'CONTRACT_REVIEW', 'VENDOR_ASSESSMENT', 'SECURITY_AUDIT', 'GENERAL']),
  scope: z.enum(['PERSONAL', 'COMPANY']), // Cannot create EVALIA prompts via API
  description: z.string().max(1000).optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
});

// Content filtering for enterprise compliance
const isInappropriateContent = (content: string): boolean => {
  const inappropriatePatterns = [
    /hack/i, /attack/i, /exploit/i, /bypass/i, /penetrate/i,
    /illegal/i, /fraud/i, /scam/i, /unauthorized/i,
    /harmful content/i, /inappropriate/i, /malicious/i,
    /piracy/i, /copyright violation/i, /stolen/i,
  ];
  
  return inappropriatePatterns.some(pattern => pattern.test(content));
};

// Security audit logging with development mode safety
const logSecurityEvent = async (
  eventType: string,
  userId: string,
  organizationId: string,
  details: Record<string, any>,
  request: Request
) => {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown';
  const userAgent = request.headers.get('user-agent') || 'unknown';
  
  console.log(`[SECURITY_AUDIT] PROMPT_LIBRARY:${eventType}`, {
    userId,
    organizationId,
    ipAddress: ip,
    userAgent,
    timestamp: new Date().toISOString(),
    details,
  });
  
  // Store in audit database for SOC2 compliance (skip in development if database is not ready)
  try {
    await database.userActivityLog.create({
      data: {
        userId,
        organizationId,
        action: `PROMPT_LIBRARY_${eventType}`,
        resource: 'prompt_library',
        details,
        ipAddress: ip,
        userAgent,
        sessionId: request.headers.get('x-session-id') || undefined,
      },
    });
  } catch (error) {
    if (apiConfig.isDevelopment) {
      console.warn('[DEV MODE] Security audit logging skipped:', error instanceof Error ? error.message : 'Unknown error');
    } else {
      throw error; // In production, audit logging failures should fail the request
    }
  }
};

// Development mode authentication bypass for testing
const getAuthContext = async () => {
  if (apiConfig.isDevelopment) {
    // In development, use mock auth data if real auth fails
    try {
      const user = await currentUser();
      const { orgId } = await auth();
      
      if (user && orgId) {
        return { user, orgId };
      }
    } catch (error) {
      console.warn('[DEV MODE] Authentication failed, using mock auth:', error instanceof Error ? error.message : 'Unknown error');
    }
    
    // Fallback to mock auth for development
    return {
      user: {
        id: 'dev-user-123',
        fullName: 'Development User',
        emailAddresses: [{ emailAddress: 'dev@localhost.com' }],
        imageUrl: null,
      },
      orgId: 'dev-org-123',
    };
  }
  
  // Production mode requires real authentication
  const user = await currentUser();
  const { orgId } = await auth();
  
  if (!user || !orgId) {
    throw new Error('Authentication required');
  }
  
  return { user, orgId };
};

// GET /api/prompt-library - Retrieve prompts with filtering
export async function GET(request: NextRequest) {
  try {
    // Bot protection (skip in development)
    if (apiConfig.isProduction) {
      await secure(['CATEGORY:SEARCH_ENGINE', 'CATEGORY:MONITOR'], request);
    }

    // Authentication check with development fallback
    const { user, orgId } = await getAuthContext();

    // Rate limiting check (skip in development)
    if (apiConfig.enableRateLimiting) {
      const identifier = `user:${user.id}`;
      const rateLimitResult = await promptLibraryRateLimiter.limit(identifier);
      
      if (!rateLimitResult.success) {
        await logSecurityEvent(
          'RATE_LIMIT_EXCEEDED',
          user.id,
          orgId,
          { endpoint: 'GET /api/prompt-library' },
          request
        );
        
        return NextResponse.json(
          {
            error: 'Rate limit exceeded. Please wait before making another request.',
            type: 'rate_limit_exceeded',
            resetTime: new Date(rateLimitResult.reset).toISOString(),
          },
          {
            status: 429,
            headers: {
              'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
              'X-RateLimit-Reset': rateLimitResult.reset.toString(),
              'Retry-After': Math.ceil((rateLimitResult.reset - Date.now()) / 1000).toString(),
            },
          }
        );
      }
    }

    // Parse and validate query parameters
    const searchParams = request.nextUrl.searchParams;
    const queryInput = {
      scope: searchParams.get('scope') || undefined,
      category: searchParams.get('category') || undefined,
      search: searchParams.get('search') || undefined,
      limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined,
      offset: searchParams.get('offset') ? parseInt(searchParams.get('offset')!) : undefined,
    };

    const validatedQuery = GetPromptsSchema.parse(queryInput);

    // Build database query with multi-tenant isolation
    const whereClause: any = {
      isActive: true, // Only return active prompts
      AND: [
        // Multi-tenant isolation: user can see their own prompts, company prompts, and Evalia templates
        {
          OR: [
            { scope: 'EVALIA' }, // Everyone can see Evalia templates
            { scope: 'COMPANY', organizationId: orgId }, // Company prompts for user's org
            { scope: 'PERSONAL', userId: user.id, organizationId: orgId }, // User's personal prompts
          ],
        },
      ],
    };

    // Apply filters
    if (validatedQuery.scope) {
      whereClause.scope = validatedQuery.scope;
      
      // Additional security: personal prompts must belong to the user
      if (validatedQuery.scope === 'PERSONAL') {
        whereClause.userId = user.id;
      }
      
      // Additional security: company prompts must belong to user's organization
      if (validatedQuery.scope === 'COMPANY') {
        whereClause.organizationId = orgId;
      }
    }

    if (validatedQuery.category) {
      whereClause.category = validatedQuery.category;
    }

    if (validatedQuery.search) {
      whereClause.OR = [
        { title: { contains: validatedQuery.search, mode: 'insensitive' } },
        { description: { contains: validatedQuery.search, mode: 'insensitive' } },
        { tags: { has: validatedQuery.search } },
      ];
    }

    // Execute query with pagination
    const [prompts, totalCount] = await Promise.all([
      database.promptLibrary.findMany({
        where: whereClause,
        select: {
          id: true,
          title: true,
          description: true,
          category: true,
          scope: true,
          tags: true,
          usageCount: true,
          createdAt: true,
          updatedAt: true,
          createdBy: true,
          // Only include content preview for security
          content: false, // Full content only returned when specifically requested
        },
        orderBy: [
          { usageCount: 'desc' }, // Most popular first
          { createdAt: 'desc' }, // Then most recent
        ],
        take: validatedQuery.limit,
        skip: validatedQuery.offset,
      }),
      database.promptLibrary.count({ where: whereClause }),
    ]);

    // Security audit log
    await logSecurityEvent(
      'PROMPTS_RETRIEVED',
      user.id,
      orgId,
      {
        scope: validatedQuery.scope,
        category: validatedQuery.category,
        resultCount: prompts.length,
        totalAvailable: totalCount,
      },
      request
    );

    return NextResponse.json({
      prompts,
      pagination: {
        total: totalCount,
        limit: validatedQuery.limit,
        offset: validatedQuery.offset,
        hasMore: validatedQuery.offset + validatedQuery.limit < totalCount,
      },
      meta: {
        scopeFilter: validatedQuery.scope,
        categoryFilter: validatedQuery.category,
        searchQuery: validatedQuery.search,
      },
    });

  } catch (error) {
    console.error('[Prompt Library API] GET failed:', error);
    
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

    // Enhanced error handling for development
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const statusCode = error instanceof Error && error.message.includes('Authentication required') ? 401 : 500;
    
    if (apiConfig.isDevelopment) {
      console.error('[DEV MODE] Full error details:', error);
      return NextResponse.json(
        { 
          error: 'Development mode error',
          details: errorMessage,
          stack: error instanceof Error ? error.stack : undefined,
        },
        { status: statusCode }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/prompt-library - Create new prompt
export async function POST(request: NextRequest) {
  try {
    // Bot protection (skip in development)
    if (apiConfig.isProduction) {
      await secure(['CATEGORY:SEARCH_ENGINE', 'CATEGORY:MONITOR'], request);
    }

    // Authentication check with development fallback
    const { user, orgId } = await getAuthContext();

    // Rate limiting check (skip in development)
    if (apiConfig.enableRateLimiting) {
      const identifier = `user:${user.id}`;
      const rateLimitResult = await promptLibraryRateLimiter.limit(identifier);
      
      if (!rateLimitResult.success) {
        await logSecurityEvent(
          'CREATE_RATE_LIMITED',
          user.id,
          orgId,
          { endpoint: 'POST /api/prompt-library' },
          request
        );
        
        return NextResponse.json(
          {
            error: 'Rate limit exceeded. Please wait before creating another prompt.',
            type: 'rate_limit_exceeded',
            resetTime: new Date(rateLimitResult.reset).toISOString(),
          },
          { status: 429 }
        );
      }
    }

    // Parse and validate request body
    const body = await request.json();
    const validatedInput = CreatePromptSchema.parse(body);

    // Content security validation
    if (isInappropriateContent(validatedInput.title) || 
        isInappropriateContent(validatedInput.content) ||
        (validatedInput.description && isInappropriateContent(validatedInput.description))) {
      
      await logSecurityEvent(
        'INAPPROPRIATE_CONTENT_BLOCKED',
        user.id,
        orgId,
        {
          title: validatedInput.title.substring(0, 100),
          contentLength: validatedInput.content.length,
        },
        request
      );
      
      return NextResponse.json(
        {
          error: 'Content contains inappropriate material. Please ensure your prompt complies with our usage policies.',
          code: 'CONTENT_VIOLATION'
        },
        { status: 400 }
      );
    }

    // Create the prompt with proper multi-tenant isolation
    const newPrompt = await database.promptLibrary.create({
      data: {
        title: validatedInput.title,
        content: validatedInput.content,
        category: validatedInput.category,
        scope: validatedInput.scope,
        description: validatedInput.description,
        tags: validatedInput.tags || [],
        userId: validatedInput.scope === 'PERSONAL' ? user.id : null,
        organizationId: orgId,
        createdBy: user.id,
        usageCount: 0,
      },
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        scope: true,
        tags: true,
        createdAt: true,
      },
    });

    // Security audit log
    await logSecurityEvent(
      'PROMPT_CREATED',
      user.id,
      orgId,
      {
        promptId: newPrompt.id,
        category: newPrompt.category,
        scope: newPrompt.scope,
        titleLength: validatedInput.title.length,
        contentLength: validatedInput.content.length,
      },
      request
    );

    return NextResponse.json({
      prompt: newPrompt,
      message: 'Prompt created successfully',
    }, { status: 201 });

  } catch (error) {
    console.error('[Prompt Library API] POST failed:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: 'Invalid input data',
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

    // Enhanced error handling for development
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const statusCode = error instanceof Error && error.message.includes('Authentication required') ? 401 : 500;
    
    if (apiConfig.isDevelopment) {
      console.error('[DEV MODE] Full error details:', error);
      return NextResponse.json(
        { 
          error: 'Development mode error',
          details: errorMessage,
          stack: error instanceof Error ? error.stack : undefined,
        },
        { status: statusCode }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 