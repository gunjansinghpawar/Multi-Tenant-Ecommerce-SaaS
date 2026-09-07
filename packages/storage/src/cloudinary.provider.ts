import { StorageProvider } from '@commercex/types';
import { v2 as cloudinary } from 'cloudinary';

export class CloudinaryStorageProvider implements StorageProvider {
  constructor() {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
  }

  async uploadFile(buffer: Buffer, filename: string, mimeType: string, path: string = 'general'): Promise<string> {
    return new Promise((resolve, reject) => {
      const publicId = filename.split('.')[0]; 
      
      const stream = cloudinary.uploader.upload_stream(
        { 
          folder: path, 
          public_id: publicId, 
          resource_type: 'auto' 
        },
        (error, result) => {
          if (error) {
            reject(new Error(`Cloudinary upload failed: ${error.message}`));
          } else if (result) {
            resolve(result.secure_url);
          } else {
            reject(new Error("Cloudinary upload returned no result."));
          }
        }
      );
      stream.end(buffer);
    });
  }

  async deleteFile(path: string): Promise<boolean> {
    try {
      const result = await cloudinary.uploader.destroy(path);
      return result.result === 'ok';
    } catch (error: any) {
      console.error(`[CloudinaryStorageProvider] Delete failed: ${error.message}`);
      return false;
    }
  }

  async getSignedUrl(path: string, expiresIn: number = 3600): Promise<string> {
    return cloudinary.url(path, { sign_url: true, expires_at: Math.floor(Date.now() / 1000) + expiresIn });
  }
}
