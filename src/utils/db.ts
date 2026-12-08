import type { Db } from 'mongodb';
import { MongoClient } from 'mongodb';

import { envConfig } from '@/config/env'; // path may need '@' alias resolution

let dbInstance: Db | null = null;

export async function connectDb(): Promise<Db> {
  if (dbInstance) {
    return dbInstance;
  }

  const uri =
    envConfig.mongo.connectionString ||
    `mongodb://${envConfig.mongo.host}:${envConfig.mongo.port}`;

  const client = new MongoClient(uri, {
    auth:
      envConfig.mongo.username && envConfig.mongo.password
        ? {
          username: envConfig.mongo.username,
          password: envConfig.mongo.password,
        }
        : undefined,
  });

  await client.connect();

  dbInstance = client.db(envConfig.mongo.database);
  console.log(`✅ Connected to MongoDB: ${envConfig.mongo.database}`);
  return dbInstance;
}

// Getter used after initial connect
export function getDb(): Db {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call connectDb() first.');
  }
  return dbInstance;
}
