import mongoose from 'mongoose';
import { env } from './env.js';

// Serverless functions can be re-used between requests, so the connection
// promise is cached and only created once per instance.
let connecting: Promise<typeof mongoose> | null = null;

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return mongoose;
  if (!env.mongoUri) throw new Error('MONGODB_URI is missing in the environment');

  connecting ??= mongoose
    .connect(env.mongoUri, { dbName: env.dbName, serverSelectionTimeoutMS: 10000 })
    .then((conn) => {
      console.log(`MongoDB connected (${env.dbName})`);
      return conn;
    })
    .catch((error) => {
      connecting = null;
      throw error;
    });

  return connecting;
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
  connecting = null;
};
