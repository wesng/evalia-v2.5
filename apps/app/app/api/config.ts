/**
 * API Configuration with Environment-Aware Settings
 * Replaces hardcoded process.env checks throughout the API
 */
export const apiConfig = {
  /** Enable rate limiting in production environments */
  enableRateLimiting: process.env.NODE_ENV === 'production' || process.env.ENABLE_RATE_LIMITING === 'true',
  
  /** API timeout configurations */
  timeouts: {
    default: 30,
    documentProcessing: 60,
  },
  
  /** Rate limiting configurations */
  rateLimits: {
    chat: {
      requests: 20,
      window: '60 s',
    },
    documentUpload: {
      requests: 10, 
      window: '60 s',
    },
  },
  
  /** Feature flags for development */
  features: {
    aiChat: true,
    documentAnalysis: true,
    collaboration: true,
  },
  
  /** Environment detection utilities */
  isDevelopment: process.env.NODE_ENV === 'development',
  isTest: process.env.NODE_ENV === 'test',
  isProduction: process.env.NODE_ENV === 'production',
} as const; 