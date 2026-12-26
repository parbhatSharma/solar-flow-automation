import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';

async function shutdown(signal: string) {
  console.info(`Received ${signal}. Shutting down gracefully...`);
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await connectDatabase();
  app.listen(env.PORT, () => console.info(`SolarFlow API listening on http://localhost:${env.PORT}`));
} catch (error) {
  console.error('Unable to start SolarFlow API. Check MONGODB_URI and network access.', error);
  process.exit(1);
}


