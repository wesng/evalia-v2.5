import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';
import { auth, currentUser } from '@repo/auth/server';
import { database } from '@repo/database';
import { createRateLimiter, slidingWindow } from '@repo/rate-limit';
import { secure } from '@repo/security';
import { apiConfig } from '../../config';

// Enterprise rate limiting for individual prompt access
const promptDetailsRateLimiter = createRateLimiter({
  limiter: slidingWindow(50, '60 s'), // Higher limit for viewing prompts
  prefix: 'prompt-details-api',
});

// Input validation for prompt updates
const UpdatePromptSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  content: z.string().min(10).max(5000).optional(),
  description: z.string().max(1000).optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
});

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
  
  console.log(`[SECURITY_AUDIT] PROMPT_DETAILS:${eventType}`, {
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
        action: `PROMPT_DETAILS_${eventType}`,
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

// GET /api/prompt-library/[id] - Get full prompt details with content
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Bot protection (skip in development)
    if (apiConfig.isProduction) {
      await secure(['CATEGORY:SEARCH_ENGINE', 'CATEGORY:MONITOR'], request);
    }

    // Authentication check with development fallback
    const { user, orgId } = await getAuthContext();
    
    // Await params to comply with Next.js async dynamic routes
    const { id } = await params;

    // Rate limiting check (skip in development)
    if (apiConfig.enableRateLimiting) {
      const identifier = `user:${user.id}`;
      const rateLimitResult = await promptDetailsRateLimiter.limit(identifier);
      
      if (!rateLimitResult.success) {
        await logSecurityEvent(
          'RATE_LIMIT_EXCEEDED',
          user.id,
          orgId,
          { endpoint: `GET /api/prompt-library/${id}` },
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

    // Validate prompt ID format
    if (!id || typeof id !== 'string') {
      return NextResponse.json(
        { error: 'Invalid prompt ID' },
        { status: 400 }
      );
    }

    // Fetch prompt with security checks
    const prompt = await database.promptLibrary.findFirst({
      where: {
        id: id,
        isActive: true,
        // Multi-tenant isolation: user can only access prompts they have permission to see
        OR: [
          { scope: 'EVALIA' }, // Everyone can see Evalia templates
          { scope: 'COMPANY', organizationId: orgId }, // Company prompts for user's org
          { scope: 'PERSONAL', userId: user.id, organizationId: orgId }, // User's personal prompts
        ],
      },
      select: {
        id: true,
        title: true,
        content: true, // Full content included for this endpoint
        description: true,
        category: true,
        scope: true,
        tags: true,
        usageCount: true,
        lastUsedAt: true,
        createdAt: true,
        updatedAt: true,
        createdBy: true,
        userId: true,
        organizationId: true,
      },
    });

    if (!prompt) {
      await logSecurityEvent(
        'PROMPT_ACCESS_DENIED',
        user.id,
        orgId,
        { promptId: id, reason: 'Not found or access denied' },
        request
      );
      
      return NextResponse.json(
        { error: 'Prompt not found or access denied' },
        { status: 404 }
      );
    }

    // Track usage for analytics (async, don't wait, skip in development if it fails)
    database.promptLibrary.update({
      where: { id: id },
      data: {
        usageCount: { increment: 1 },
        lastUsedAt: new Date(),
      },
    }).catch(error => {
      console.warn('[Prompt Library] Failed to update usage count:', error);
    });

    // Log usage for SOC2 compliance (skip in development if it fails)
    if (!apiConfig.isDevelopment) {
      database.promptUsageLog.create({
        data: {
          promptId: id,
          userId: user.id,
          organizationId: orgId,
          usedAt: new Date(),
          ipAddress: request.headers.get('x-forwarded-for')?.split(',')[0] || undefined,
          userAgent: request.headers.get('user-agent') || undefined,
        },
      }).catch(error => {
        console.warn('[Prompt Library] Failed to log usage:', error);
      });
    }

    // Security audit log
    await logSecurityEvent(
      'PROMPT_ACCESSED',
      user.id,
      orgId,
      {
        promptId: id,
        promptTitle: prompt.title,
        promptScope: prompt.scope,
        promptCategory: prompt.category,
      },
      request
    );

    return NextResponse.json({
      prompt,
      meta: {
        canEdit: prompt.scope === 'PERSONAL' && prompt.userId === user.id,
        canDelete: prompt.scope === 'PERSONAL' && prompt.userId === user.id,
        isOwner: prompt.createdBy === user.id,
      },
    });

  } catch (error) {
    console.error('[Prompt Library API] GET prompt details failed:', error);
    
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

// PUT /api/prompt-library/[id] - Update prompt (personal prompts only)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    // Rate limiting check (stricter for updates)
    if (apiConfig.enableRateLimiting) {
      const identifier = `user:${user.id}`;
      const rateLimitResult = await promptDetailsRateLimiter.limit(identifier);
      
      if (!rateLimitResult.success) {
        await logSecurityEvent(
          'UPDATE_RATE_LIMITED',
          user.id,
          orgId,
          { endpoint: `PUT /api/prompt-library/${params.id}` },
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

    // Validate prompt ID format
    if (!params.id || typeof params.id !== 'string') {
      return NextResponse.json(
        { error: 'Invalid prompt ID' },
        { status: 400 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const validatedInput = UpdatePromptSchema.parse(body);

    // Content security validation
    const contentToCheck = [
      validatedInput.title,
      validatedInput.content,
      validatedInput.description,
    ].filter(Boolean);

    for (const content of contentToCheck) {
      if (content && isInappropriateContent(content)) {
        await logSecurityEvent(
          'INAPPROPRIATE_CONTENT_BLOCKED',
          user.id,
          orgId,
          {
            promptId: params.id,
            action: 'update',
            contentLength: content.length,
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
    }

    // Verify ownership and update prompt
    const existingPrompt = await database.promptLibrary.findFirst({
      where: {
        id: params.id,
        scope: 'PERSONAL', // Only personal prompts can be updated
        userId: user.id, // Must be owned by the user
        organizationId: orgId, // Must belong to user's organization
        isActive: true,
      },
    });

    if (!existingPrompt) {
      await logSecurityEvent(
        'PROMPT_UPDATE_DENIED',
        user.id,
        orgId,
        { promptId: params.id, reason: 'Not found, not owned, or not personal' },
        request
      );
      
      return NextResponse.json(
        { error: 'Prompt not found or you do not have permission to edit it' },
        { status: 404 }
      );
    }

    // Update the prompt
    const updatedPrompt = await database.promptLibrary.update({
      where: { id: params.id },
      data: {
        ...validatedInput,
        updatedAt: new Date(),
      },
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        scope: true,
        tags: true,
        updatedAt: true,
      },
    });

    // Security audit log
    await logSecurityEvent(
      'PROMPT_UPDATED',
      user.id,
      orgId,
      {
        promptId: params.id,
        updatedFields: Object.keys(validatedInput),
        titleChanged: !!validatedInput.title,
        contentChanged: !!validatedInput.content,
      },
      request
    );

    return NextResponse.json({
      prompt: updatedPrompt,
      message: 'Prompt updated successfully',
    });

  } catch (error) {
    console.error('[Prompt Library API] PUT prompt failed:', error);
    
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

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// DELETE /api/prompt-library/[id] - Delete prompt (personal prompts only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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
      const rateLimitResult = await promptDetailsRateLimiter.limit(identifier);
      
      if (!rateLimitResult.success) {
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

    // Validate prompt ID format
    if (!params.id || typeof params.id !== 'string') {
      return NextResponse.json(
        { error: 'Invalid prompt ID' },
        { status: 400 }
      );
    }

    // Verify ownership and perform soft delete
    const promptToDelete = await database.promptLibrary.findFirst({
      where: {
        id: params.id,
        scope: 'PERSONAL', // Only personal prompts can be deleted
        userId: user.id, // Must be owned by the user
        organizationId: orgId, // Must belong to user's organization
        isActive: true,
      },
    });

    if (!promptToDelete) {
      await logSecurityEvent(
        'PROMPT_DELETE_DENIED',
        user.id,
        orgId,
        { promptId: params.id, reason: 'Not found, not owned, or not personal' },
        request
      );
      
      return NextResponse.json(
        { error: 'Prompt not found or you do not have permission to delete it' },
        { status: 404 }
      );
    }

    // Soft delete (SOC2 compliance - maintain audit trail)
    await database.promptLibrary.update({
      where: { id: params.id },
      data: {
        isActive: false,
        updatedAt: new Date(),
      },
    });

    // Security audit log
    await logSecurityEvent(
      'PROMPT_DELETED',
      user.id,
      orgId,
      {
        promptId: params.id,
        promptTitle: promptToDelete.title,
        promptScope: promptToDelete.scope,
        deletionType: 'soft_delete',
      },
      request
    );

    return NextResponse.json({
      message: 'Prompt deleted successfully',
    });

  } catch (error) {
    console.error('[Prompt Library API] DELETE prompt failed:', error);
    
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