-- CreateEnum
CREATE TYPE "prompt_category" AS ENUM ('DPA', 'SOC2', 'TERMS_OF_SERVICE', 'PRIVACY_POLICY', 'COMPLIANCE', 'RISK_ASSESSMENT', 'CONTRACT_REVIEW', 'VENDOR_ASSESSMENT', 'SECURITY_AUDIT', 'GENERAL');

-- CreateEnum
CREATE TYPE "prompt_scope" AS ENUM ('PERSONAL', 'COMPANY', 'EVALIA');

-- CreateTable
CREATE TABLE "prompt_library" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" "prompt_category" NOT NULL,
    "scope" "prompt_scope" NOT NULL,
    "userId" TEXT,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "usageCount" INTEGER NOT NULL DEFAULT 0,
    "lastUsedAt" TIMESTAMP(3),
    "description" TEXT,
    "tags" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "prompt_library_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prompt_usage_log" (
    "id" TEXT NOT NULL,
    "promptId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "chatSessionId" TEXT,
    "documentId" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "prompt_usage_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "storageUrl" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "pages" INTEGER,
    "characters" INTEGER,
    "processingStatus" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trust_reports" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "trustScore" DOUBLE PRECISION NOT NULL,
    "overallRisk" TEXT NOT NULL,
    "analysisData" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trust_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_conversations" (
    "id" TEXT NOT NULL,
    "title" TEXT,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "documentId" TEXT,
    "conversationType" TEXT NOT NULL DEFAULT 'general',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "promptId" TEXT,
    "tokens" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_activity_log" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resource" TEXT,
    "details" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "sessionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_activity_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "prompt_library_organizationId_scope_idx" ON "prompt_library"("organizationId", "scope");

-- CreateIndex
CREATE INDEX "prompt_library_userId_organizationId_idx" ON "prompt_library"("userId", "organizationId");

-- CreateIndex
CREATE INDEX "prompt_library_category_organizationId_idx" ON "prompt_library"("category", "organizationId");

-- CreateIndex
CREATE INDEX "prompt_library_organizationId_usageCount_idx" ON "prompt_library"("organizationId", "usageCount" DESC);

-- CreateIndex
CREATE INDEX "prompt_library_organizationId_createdAt_idx" ON "prompt_library"("organizationId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "prompt_usage_log_organizationId_usedAt_idx" ON "prompt_usage_log"("organizationId", "usedAt" DESC);

-- CreateIndex
CREATE INDEX "prompt_usage_log_userId_usedAt_idx" ON "prompt_usage_log"("userId", "usedAt" DESC);

-- CreateIndex
CREATE INDEX "prompt_usage_log_promptId_usedAt_idx" ON "prompt_usage_log"("promptId", "usedAt" DESC);

-- CreateIndex
CREATE INDEX "documents_organizationId_createdAt_idx" ON "documents"("organizationId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "documents_userId_organizationId_idx" ON "documents"("userId", "organizationId");

-- CreateIndex
CREATE INDEX "trust_reports_organizationId_createdAt_idx" ON "trust_reports"("organizationId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "trust_reports_userId_organizationId_idx" ON "trust_reports"("userId", "organizationId");

-- CreateIndex
CREATE INDEX "trust_reports_documentId_idx" ON "trust_reports"("documentId");

-- CreateIndex
CREATE INDEX "chat_conversations_organizationId_lastMessageAt_idx" ON "chat_conversations"("organizationId", "lastMessageAt" DESC);

-- CreateIndex
CREATE INDEX "chat_conversations_userId_organizationId_idx" ON "chat_conversations"("userId", "organizationId");

-- CreateIndex
CREATE INDEX "chat_messages_conversationId_createdAt_idx" ON "chat_messages"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "user_activity_log_organizationId_createdAt_idx" ON "user_activity_log"("organizationId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "user_activity_log_userId_createdAt_idx" ON "user_activity_log"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "user_activity_log_action_organizationId_idx" ON "user_activity_log"("action", "organizationId");
