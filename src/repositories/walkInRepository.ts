import {
  Collection,
  Db,
  Document,
  ObjectId,
  WithId,
} from 'mongodb';

import {
  CreateWalkInDTO,
  UpdateWalkInDTO,
  WalkInPriority,
  WalkInStatus,
  WalkInTicketDTO,
} from '@walkinwatch/common/types';

interface WalkInDocument extends Omit<WalkInTicketDTO, 'id'> {
  id?: string;
  _id?: ObjectId;
  priorityRank?: number;
}

const mapTicket = (ticket: any): WalkInTicketDTO => {
  const { _id, priorityRank, ...rest } = ticket as WalkInDocument;
  return {
    id: _id ? _id.toString() : (ticket.id as string),
    ...rest,
  } as WalkInTicketDTO;
};

export class WalkInRepository {
  private collection: Collection;

  constructor(db: Db) {
    this.collection = db.collection('walkins');
    this.collection.createIndex({ clinicId: 1, issuedAt: 1 }).catch(() => {});
    this.collection.createIndex({ clinicId: 1, status: 1, priorityRank: 1, issuedAt: 1 }).catch(() => {});
  }

  private priorityRank(priority: WalkInPriority): number {
    return priority === 'URGENT' ? 0 : 1;
  }

  private async nextTokenNumber(clinicId: string): Promise<number> {
    const latest = await this.collection
      .find({ clinicId })
      .sort({ tokenNumber: -1 })
      .limit(1)
      .next();

    return latest ? (latest as WalkInDocument).tokenNumber + 1 : 1;
  }

  private formatToken(tokenNumber: number): string {
    return `WW-${String(tokenNumber).padStart(3, '0')}`;
  }

  public async create(
    data: CreateWalkInDTO & { issuedBy: string },
  ): Promise<WalkInTicketDTO> {
    const tokenNumber = await this.nextTokenNumber(data.clinicId);
    const priority = data.priority ?? ('STANDARD' as WalkInPriority);
    const document: WalkInDocument = {
      ...data,
      priority,
      priorityRank: this.priorityRank(priority),
      status: 'WAITING' as WalkInStatus,
      tokenNumber,
      token: this.formatToken(tokenNumber),
      issuedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      calledAt: undefined,
      completedAt: undefined,
    };

    const result = await this.collection.insertOne(document);
    return mapTicket({ _id: result.insertedId, ...document });
  }

  public async findByClinicId(clinicId: string): Promise<WalkInTicketDTO[]> {
    const tickets = await this.collection
      .find({ clinicId })
      .sort({ priorityRank: 1, issuedAt: 1 })
      .toArray();
    return tickets.map(mapTicket);
  }

  public async findById(id: string): Promise<WalkInTicketDTO | null> {
    const ticket = await this.collection.findOne({ _id: new ObjectId(id) });
    return ticket ? mapTicket(ticket) : null;
  }

  public async update(
    id: string,
    updates: UpdateWalkInDTO,
  ): Promise<WalkInTicketDTO | null> {
    const { priority, ...rest } = updates;
    const updatePayload: Partial<WalkInDocument> = {
      ...rest,
      updatedAt: new Date(),
    };
    if (priority) {
      updatePayload.priority = priority;
      updatePayload.priorityRank = this.priorityRank(priority);
    }

    const result = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      {
        $set: updatePayload,
      },
      { returnDocument: 'after' },
    );

    return result ? mapTicket(result) : null;
  }

  public async delete(id: string): Promise<boolean> {
    const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount === 1;
  }

  public async getNextWaiting(clinicId: string): Promise<WalkInTicketDTO | null> {
    const ticket = await this.collection
      .find({ clinicId, status: 'WAITING' })
      .sort({ priorityRank: 1, issuedAt: 1 })
      .limit(1)
      .next();

    return ticket ? mapTicket(ticket) : null;
  }
}
