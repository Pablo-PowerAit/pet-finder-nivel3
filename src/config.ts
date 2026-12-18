import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL || '',
  databaseSsl: process.env.DATABASE_SSL === 'true',
  jwtSecret: process.env.JWT_SECRET || '',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || ''
  },
  algolia: {
    appId: process.env.ALGOLIA_APP_ID || '',
    apiKey: process.env.ALGOLIA_API_KEY || '',
    indexName: process.env.ALGOLIA_INDEX_NAME || 'pet_reports'
  },
  resend: {
    apiKey: process.env.RESEND_API_KEY || '',
    from: process.env.RESEND_FROM_EMAIL || ''
  },
  mapboxPublicToken: process.env.MAPBOX_PUBLIC_TOKEN || '',
  frontendOrigin: process.env.FRONTEND_ORIGIN || ''
};

export function requireStartupConfig(): void {
  if (!config.databaseUrl) throw new Error('Falta DATABASE_URL en .env');
  if (config.jwtSecret.length < 32 || config.jwtSecret === 'replace-with-a-long-random-secret') {
    throw new Error('JWT_SECRET debe ser una clave aleatoria de al menos 32 caracteres');
  }
}
