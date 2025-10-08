import {
  Collection,
  Db,
  Document,
  ObjectId,
  WithId,
} from 'mongodb';

import {
  UpdateWaitTimeDTO,
  WaitTimeSnapshotDTO,
} from '@walkinwatch/common/types';

interface WaitTimeDocument extends Omit<WaitTimeSnapshotDTO, 'id'> {
  id?: string;
}

const mapSnapshot = (snapshot: WithId<Document>): WaitTimeSnapshotDTO => {
  const { _id, ...rest } = snapshot as WithId<Document> & WaitTimeDocument;
  return {
    id: _id.toString(),
    ...rest,
  };
};

export class WaitTimeRepository {
  private collection: Collection;

  constructor(db: Db) {
    this.collection = db.collection('wait_times');
    this.collection.createIndex({ clinicId: 1 }, { unique: true }).catch(() => {});
  }

  public async upsert(
    clinicId: string,
    data: UpdateWaitTimeDTO & { updatedBy: string },
  ): Promise<WaitTimeSnapshotDTO> {
    const now = new Date();
    const result = await this.collection.findOneAndUpdate(
      { clinicId },
      {
        $set: {
          clinicId,
          averageMinutes: data.averageMinutes,
          updatedBy: data.updatedBy,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { returnDocument: 'after', upsert: true },
    );

    return mapSnapshot(result!);
  }

  public async getByClinicId(clinicId: string): Promise<WaitTimeSnapshotDTO | null> {
    const snapshot = await this.collection.findOne({ clinicId });
    return snapshot ? mapSnapshot(snapshot) : null;
  }
}
