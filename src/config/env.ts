import 'dotenv/config';

const read = (key: string, fallback = '') => process.env[key]?.trim() || fallback;

export const env = {
  nodeEnv: read('NODE_ENV', 'development'),
  port: Number(read('PORT', '5000')),
  mongoUri: read('MONGODB_URI'),
  dbName: read('DB_NAME', 'greenbin'),
  clientUrl: read('CLIENT_URL', 'http://localhost:3000').replace(/\/$/, ''),
  stripe: {
    secretKey: read('STRIPE_SECRET_KEY'),
    webhookSecret: read('STRIPE_WEBHOOK_SECRET'),
    currency: read('PAYMENT_CURRENCY', 'bdt').toLowerCase(),
  },
  cloudinary: {
    cloudName: read('CLOUDINARY_CLOUD_NAME'),
    apiKey: read('CLOUDINARY_API_KEY'),
    apiSecret: read('CLOUDINARY_API_SECRET'),
  },
  // AI_PROVIDER picks the assistant backend: 'groq' or 'gemini'
  aiProvider: read('AI_PROVIDER', process.env.GROQ_API_KEY ? 'groq' : 'gemini').toLowerCase(),
  gemini: {
    apiKey: read('GEMINI_API_KEY'),
    model: read('GEMINI_MODEL', 'gemini-2.5-flash'),
  },
  groq: {
    apiKey: read('GROQ_API_KEY'),
    model: read('GROQ_MODEL', 'openai/gpt-oss-120b'),
  },
  admin: {
    name: read('ADMIN_NAME', 'GreenBin Admin'),
    email: read('ADMIN_EMAIL').toLowerCase(),
    password: read('ADMIN_PASSWORD'),
  },
};

export const isProduction = env.nodeEnv === 'production';
