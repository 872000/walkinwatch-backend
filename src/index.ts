import type { Db, MongoClientOptions } from 'mongodb';
import { MongoClient } from 'mongodb';



import App from './app';
import { envConfig } from './config/env';

import { connectDb } from '@/utils/db';

function hasMongoCredentials(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    return Boolean(parsed.username || parsed.password);
  } catch {
    return /\/\/[^@]+@/.test(uri);
  }
}

function resolveMongoConnection(): { uri: string; options: MongoClientOptions } {
  const connectionString = envConfig.mongo.connectionString?.trim();
  const username = envConfig.mongo.username?.trim();
  const password = envConfig.mongo.password?.trim();

  const options: MongoClientOptions = {};

  if (connectionString) {
    if (username && password && !hasMongoCredentials(connectionString)) {
      options.auth = { username, password };
    }

    return { uri: connectionString, options };
  }

  const credentials =
    username && password
      ? `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`
      : '';

  const uri = `mongodb://${credentials}${envConfig.mongo.host}:${envConfig.mongo.port}/${envConfig.mongo.database}`;

  return { uri, options };
}

export async function initializeDatabase(): Promise<Db> {
  const { uri, options } = resolveMongoConnection();
  const client = await MongoClient.connect(uri, Object.keys(options).length ? options : undefined);
  return client.db(envConfig.mongo.database);
}

async function startServer() {
  try {
    const db = await connectDb();

    const app = new App(envConfig, db);
    app.start();
  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
}

void startServer();
