import type {
  Db } from 'mongodb';
import {
  MongoClient,
} from 'mongodb';

import App from './app';
import { envConfig } from './config/env';

export async function initializeDatabase(mongoUrl: string): Promise<Db> {
  const client = await MongoClient.connect(mongoUrl);
  return client.db(envConfig.mongo.database);
}

async function startServer() {
  try {
    const mongoUrl = `mongodb://${envConfig.mongo.host}:${envConfig.mongo.port}/${envConfig.mongo.database}`;
    const db = await initializeDatabase(mongoUrl);
    const app = new App(envConfig, db);
    app.start();
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

void startServer();
