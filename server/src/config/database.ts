import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDatabase(retries = 5): Promise<void> {
  mongoose.set('strictQuery', true);
  mongoose.set('debug', env.NODE_ENV === 'development');

  try {
    await mongoose.connect(env.MONGODB_URI, {
      dbName: env.DB_NAME,
      serverSelectionTimeoutMS: 15_000,
      connectTimeoutMS: 15_000,
      socketTimeoutMS: 45_000,
      maxPoolSize: env.NODE_ENV === 'production' ? 25 : 10,
      minPoolSize: env.NODE_ENV === 'production' ? 5 : 1,
      retryWrites: true,
      autoIndex: true
    });

    console.info(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  } catch (error) {
    if (retries > 0) {
      console.warn(`MongoDB connection failed. Retrying in 5 seconds (${retries} retries left)...`);
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      return connectDatabase(retries - 1);
    }

    console.error('MongoDB connection failed after retries.', error);
    throw error;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.info('MongoDB disconnected.');
  }
}
