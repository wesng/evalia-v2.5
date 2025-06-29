import 'server-only';

import { Pool, neonConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import ws from 'ws';
import { PrismaClient } from './generated/client';
import { keys } from './keys';

const globalForPrisma = global as unknown as { prisma: PrismaClient };

// Development-friendly database initialization
const initializeDatabase = () => {
  try {
    const databaseUrl = keys().DATABASE_URL;

    if (!databaseUrl) {
      // Use standard PrismaClient without adapter for development
      return new PrismaClient();
    }

    // Only use Neon adapter if WebSocket is available and URL is valid
    if (typeof WebSocket !== 'undefined' || ws) {
      neonConfig.webSocketConstructor = ws;

      try {
        const pool = new Pool({ connectionString: databaseUrl });
        const adapter = new PrismaNeon(pool);
        return new PrismaClient({ adapter });
      } catch (_adapterError) {
        return new PrismaClient();
      }
    }

    // Fallback to standard Prisma client
    return new PrismaClient();
  } catch (_error) {
    // Return a standard PrismaClient as fallback
    return new PrismaClient();
  }
};

export const database = globalForPrisma.prisma || initializeDatabase();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = database;
}

export * from './generated/client';
export { PrismaClient } from './generated/client';

// Export specific types for better developer experience
export type {
  PromptLibrary,
  PromptCategory,
  PromptScope,
  PromptUsageLog,
  Document,
  TrustReport,
  ChatConversation,
  ChatMessage,
  UserActivityLog,
} from './generated/client';
