/**
 * Storage provider interface for uploading files
 */
export interface StorageProvider {
  /**
   * Uploads a file to the storage provider.
   * @param file The file to upload.
   * @param folder The folder to store the file in.
   * @returns A promise that resolves with the public URL of the uploaded file.
   */
  upload: (file: File, folder?: string) => Promise<{ url: string }>;
}

/**
 * Configuration for storage providers
 */
export interface StorageConfig {
  provider: 'vercel-blob' | 'local' | 's3';
  config?: Record<string, any>;
}

/**
 * Creates a storage provider based on configuration
 */
export function createStorageProvider(config: StorageConfig): StorageProvider {
  switch (config.provider) {
    case 'vercel-blob':
      return createVercelBlobProvider();
    case 'local':
      return createLocalProvider(config.config?.basePath || './uploads');
    case 's3':
      return createS3Provider(config.config);
    default:
      throw new Error(`Unsupported storage provider: ${config.provider}`);
  }
}

/**
 * Vercel Blob storage implementation
 */
function createVercelBlobProvider(): StorageProvider {
  return {
    async upload(file: File, folder: string = 'files'): Promise<{ url: string }> {
      // Dynamic import to avoid bundling issues
      const { put } = await import('@vercel/blob');
      
      if (!file.name) {
        throw new Error('A file name must be provided for the upload.');
      }

      const pathname = `${folder}/${file.name}`;

      const blob = await put(pathname, file, {
        access: 'public',
        addRandomSuffix: true, // Automatically add unique suffix to prevent conflicts
      });

      return { url: blob.url };
    }
  };
}

/**
 * Local filesystem storage implementation (for development)
 */
function createLocalProvider(basePath: string): StorageProvider {
  return {
    async upload(file: File, folder: string = 'files'): Promise<{ url: string }> {
      // In a real implementation, this would save to the filesystem
      // For now, return a mock URL for development
      const fileName = file.name || 'unnamed-file';
      const mockUrl = `http://localhost:3000/uploads/${folder}/${fileName}`;
      
      console.log(`[Local Storage] Mock upload: ${file.name} → ${mockUrl}`);
      
      return { url: mockUrl };
    }
  };
}

/**
 * AWS S3 storage implementation (placeholder)
 */
function createS3Provider(config: any): StorageProvider {
  return {
    async upload(file: File, folder: string = 'files'): Promise<{ url: string }> {
      throw new Error('S3 storage provider not implemented yet');
    }
  };
}

/**
 * Default storage instance - automatically configured based on environment
 */
function createDefaultStorage(): StorageProvider {
  // Check environment variables to determine which provider to use
  const hasVercelBlob = typeof process !== 'undefined' && process.env?.BLOB_READ_WRITE_TOKEN;
  
  if (hasVercelBlob) {
    return createStorageProvider({ provider: 'vercel-blob' });
  } else {
    console.warn('[Storage] No BLOB_READ_WRITE_TOKEN found, using local storage for development');
    return createStorageProvider({ provider: 'local' });
  }
}

/**
 * Default storage instance
 */
export const storage = createDefaultStorage();
