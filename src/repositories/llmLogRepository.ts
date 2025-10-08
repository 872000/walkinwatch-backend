import type { Collection, Db } from 'mongodb';

export type LlmLogDocument = {
  userId?: string;
  provider: string;
  model?: string;
  profile?: string;
  request: {
    messagesCount: number;
    responseType: string;
    options?: Record<string, unknown>;
  };
  response: {
    finishReason?: string;
    usage?: Record<string, unknown>;
  };
  createdAt: Date;
};

export class LlmLogRepository {
  private readonly collection: Collection<LlmLogDocument>;

  constructor(db: Db) {
    this.collection = db.collection<LlmLogDocument>('llm_logs');
    this.collection.createIndex({ createdAt: -1 }).catch(() => undefined);
    this.collection.createIndex({ userId: 1, createdAt: -1 }).catch(() => undefined);
  }

  public async insert(log: Omit<LlmLogDocument, 'createdAt'>): Promise<void> {
    await this.collection.insertOne({ ...log, createdAt: new Date() });
  }
}
