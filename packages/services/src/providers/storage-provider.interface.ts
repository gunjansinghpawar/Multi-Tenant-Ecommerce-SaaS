export interface UploadFileParams {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
  folder?: string;
  isPublic?: boolean;
}

export interface UploadFileResult {
  url: string;
  key: string;
  size: number;
}

/**
 * Common abstraction for Storage Providers (AWS S3, Google Cloud Storage, Cloudinary, etc.)
 */
export interface StorageProvider {
  readonly code: string;

  /**
   * Upload a file and return its public or private URL
   */
  upload(params: UploadFileParams): Promise<UploadFileResult>;

  /**
   * Delete a file by its storage key
   */
  delete(key: string): Promise<boolean>;

  /**
   * Generate a signed URL for temporary access to private files
   */
  getSignedUrl(key: string, expiresInSeconds: number): Promise<string>;
}
