import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config';
import { HttpError } from '../middleware/errors';

export function photoConfigured(): boolean {
  return !!(config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret);
}

function client() {
  if (!photoConfigured()) throw new HttpError(503, 'Falta configurar Cloudinary');
  cloudinary.config({ cloud_name: config.cloudinary.cloudName, api_key: config.cloudinary.apiKey, api_secret: config.cloudinary.apiSecret });
  return cloudinary;
}

export async function savePhoto(buffer: Buffer): Promise<{ url: string; publicId: string }> {
  const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
    const stream = client().uploader.upload_stream({ folder: 'pet-finder', resource_type: 'image' }, (error, value) => {
      if (error || !value) reject(error || new Error('No se pudo subir la foto'));
      else resolve(value);
    });
    stream.end(buffer);
  });
  return { url: result.secure_url, publicId: result.public_id };
}

export async function removePhoto(publicId: string): Promise<void> {
  if (publicId && photoConfigured()) await client().uploader.destroy(publicId);
}
