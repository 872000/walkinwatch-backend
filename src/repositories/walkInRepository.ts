// import type {
//   CreateWalkInDTO,
//   UpdateWalkInDTO,
//   WalkInPriority,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';
// import type {
//   Collection,
//   Db } from 'mongodb';
// import { ObjectId } from 'mongodb';

// interface WalkInDocument extends Omit<WalkInTicketDTO, 'id'> {
//   id?: string;
//   _id?: ObjectId;
//   priorityRank?: number;
// }

// const mapTicket = (ticket: any): WalkInTicketDTO => {
//   const { _id, ...rest } = ticket as WalkInDocument;
//   return {
//     id: _id ? _id.toString() : (ticket.id as string),
//     ...rest,
//   } as WalkInTicketDTO;
// };

// export class WalkInRepository {
//   private collection: Collection;

//   constructor(db: Db) {
//     this.collection = db.collection('walkins');
//     this.collection.createIndex({ clinicId: 1, issuedAt: 1 }).catch(() => {});
//     this.collection.createIndex({ clinicId: 1, status: 1, priorityRank: 1, issuedAt: 1 }).catch(() => {});
//   }

//   private priorityRank(priority: WalkInPriority): number {
//     return priority === 'URGENT' ? 0 : 1;
//   }

//   private async nextTokenNumber(clinicId: string): Promise<number> {
//     const latest = await this.collection
//       .find({ clinicId })
//       .sort({ tokenNumber: -1 })
//       .limit(1)
//       .next();

//     return latest ? (latest as WalkInDocument).tokenNumber + 1 : 1;
//   }

//   private formatToken(tokenNumber: number): string {
//     return `WW-${String(tokenNumber).padStart(3, '0')}`;
//   }

//   public async create(
//     data: CreateWalkInDTO & { issuedBy: string },
//   ): Promise<WalkInTicketDTO> {
//     const tokenNumber = await this.nextTokenNumber(data.clinicId);
//     const priority = data.priority ?? ('STANDARD' as WalkInPriority);
//     const document: WalkInDocument = {
//       ...data,
//       priority,
//       priorityRank: this.priorityRank(priority),
//       status: 'WAITING' as WalkInStatus,
//       tokenNumber,
//       token: this.formatToken(tokenNumber),
//       issuedAt: new Date(),
//       createdAt: new Date(),
//       updatedAt: new Date(),
//       calledAt: undefined,
//       completedAt: undefined,
//     };

//     const result = await this.collection.insertOne(document);
//     return mapTicket({ _id: result.insertedId, ...document });
//   }

//   public async findByClinicId(clinicId: string): Promise<WalkInTicketDTO[]> {
//     const tickets = await this.collection
//       .find({ clinicId })
//       .sort({ priorityRank: 1, issuedAt: 1 })
//       .toArray();
//     return tickets.map(mapTicket);
//   }

//   public async findById(id: string): Promise<WalkInTicketDTO | null> {
//     const ticket = await this.collection.findOne({ _id: new ObjectId(id) });
//     return ticket ? mapTicket(ticket) : null;
//   }

//   public async update(
//     id: string,
//     updates: UpdateWalkInDTO,
//   ): Promise<WalkInTicketDTO | null> {
//     const { priority, ...rest } = updates;
//     const updatePayload: Partial<WalkInDocument> = {
//       ...rest,
//       updatedAt: new Date(),
//     };
//     if (priority) {
//       updatePayload.priority = priority;
//       updatePayload.priorityRank = this.priorityRank(priority);
//     }

//     const result = await this.collection.findOneAndUpdate(
//       { _id: new ObjectId(id) },
//       {
//         $set: updatePayload,
//       },
//       { returnDocument: 'after' },
//     );

//     return result ? mapTicket(result) : null;
//   }

//   public async delete(id: string): Promise<boolean> {
//     const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
//     return result.deletedCount === 1;
//   }

//   public async getNextWaiting(clinicId: string): Promise<WalkInTicketDTO | null> {
//     const ticket = await this.collection
//       .find({ clinicId, status: 'WAITING' })
//       .sort({ priorityRank: 1, issuedAt: 1 })
//       .limit(1)
//       .next();

//     return ticket ? mapTicket(ticket) : null;
//   }
// }



//Version #2 :


// import type {
//   CreateWalkInDTO,
//   UpdateWalkInDTO,
//   WalkInPriority,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';
// import type { Collection, Db } from 'mongodb';
// import { ObjectId } from 'mongodb';

// interface WalkInDocument extends Omit<WalkInTicketDTO, 'id'> {
//   id?: string;
//   _id?: ObjectId;
//   priorityRank?: number;
// }

// const mapTicket = (ticket: any): WalkInTicketDTO => {
//   if (!ticket) throw new Error('Invalid walk-in record');
//   const { _id, ...rest } = ticket as WalkInDocument;
//   return {
//     id: _id ? _id.toString() : (ticket.id as string) ?? '',
//     ...rest,
//   } as WalkInTicketDTO;
// };

// export class WalkInRepository {
//   private collection: Collection<WalkInDocument>;

//   constructor(db: Db) {
//     this.collection = db.collection<WalkInDocument>('walkins');
//     this.collection.createIndex({ clinicId: 1, issuedAt: 1 }).catch(() => {});
//     this.collection.createIndex({ clinicId: 1, status: 1, priorityRank: 1, issuedAt: 1 }).catch(() => {});
//   }

//   private priorityRank(priority: WalkInPriority): number {
//     return priority === 'URGENT' ? 0 : 1;
//   }

//   private async nextTokenNumber(clinicId: string): Promise<number> {
//     const latest = await this.collection
//       .find({ clinicId })
//       .sort({ tokenNumber: -1 })
//       .limit(1)
//       .next();

//     return latest ? (latest as WalkInDocument).tokenNumber + 1 : 1;
//   }

//   private formatToken(tokenNumber: number): string {
//     return `WW-${String(tokenNumber).padStart(3, '0')}`;
//   }

//   /** ✅ Create ticket safely */
//   public async create(
//     data: CreateWalkInDTO & { issuedBy: string },
//   ): Promise<WalkInTicketDTO> {
//     const tokenNumber = await this.nextTokenNumber(data.clinicId);
//     const priority = data.priority ?? ('STANDARD' as WalkInPriority);
//     const document: WalkInDocument = {
//       ...data,
//       priority,
//       priorityRank: this.priorityRank(priority),
//       status: 'WAITING' as WalkInStatus,
//       tokenNumber,
//       token: this.formatToken(tokenNumber),
//       issuedAt: new Date(),
//       createdAt: new Date(),
//       updatedAt: new Date(),
//       calledAt: undefined,
//       completedAt: undefined,
//     };

//     const result = await this.collection.insertOne(document);
//     return mapTicket({ _id: result.insertedId, ...document });
//   }

//   /** ✅ Find tickets by clinic */
//   public async findByClinicId(clinicId: string): Promise<WalkInTicketDTO[]> {
//     const tickets = await this.collection
//       .find({ clinicId })
//       .sort({ priorityRank: 1, issuedAt: 1 })
//       .toArray();
//     return tickets.map(mapTicket);
//   }

//   /** ✅ Find single ticket */
//   public async findById(id: string): Promise<WalkInTicketDTO | null> {
//     const ticket = await this.collection.findOne({ _id: new ObjectId(id) });
//     return ticket ? mapTicket(ticket) : null;
//   }

//   /** ✅ Update ticket safely */
//   public async update(
//     id: string,
//     updates: UpdateWalkInDTO,
//   ): Promise<WalkInTicketDTO | null> {
//     const { priority, ...rest } = updates;
//     const updatePayload: Partial<WalkInDocument> = {
//       ...rest,
//       updatedAt: new Date(),
//     };

//     if (priority) {
//       updatePayload.priority = priority;
//       updatePayload.priorityRank = this.priorityRank(priority);
//     }

//     const result = await this.collection.findOneAndUpdate(
//       { _id: new ObjectId(id) },
//       { $set: updatePayload },
//       { returnDocument: 'after' },
//     );

//     const updatedDoc = (result as any)?.document ?? (result as any)?.value;
//     if (!updatedDoc) return null;

//     return mapTicket(updatedDoc);
//   }

//   /** ✅ Delete ticket */
//   public async delete(id: string): Promise<boolean> {
//     const result = await this.collection.deleteOne({ _id: new ObjectId(id) });
//     return result.deletedCount === 1;
//   }

//   /** ✅ Get next waiting ticket */
//   public async getNextWaiting(clinicId: string): Promise<WalkInTicketDTO | null> {
//     const ticket = await this.collection
//       .find({ clinicId, status: 'WAITING' })
//       .sort({ priorityRank: 1, issuedAt: 1 })
//       .limit(1)
//       .next();

//     return ticket ? mapTicket(ticket) : null;
//   }
// }



//Version #3:

// import type {
//   CreateWalkInDTO,
//   WalkInPriority,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';
// import type { Collection, Db } from 'mongodb';
// import { ObjectId } from 'mongodb';


// interface WalkInDocument extends Omit<WalkInTicketDTO, 'id'> {
//   _id?: ObjectId;
//   id?: string;
//   priorityRank?: number;
//   isRemoved?: boolean;
//   inRoomAt?: Date | null;   // ✅ added
//   cancelledAt?: Date | null; // ✅ optional for tracking

//   // ✅ NEW — keeps a full log of status changes
//   statusHistory?: {
//     from: WalkInStatus;
//     to: WalkInStatus;
//     changedAt: Date;
//   }[];
// }


// const mapTicket = (doc: WalkInDocument): WalkInTicketDTO => ({
//   id: doc._id?.toString() ?? doc.id ?? '',
//   ...doc,
// });

// export class WalkInRepository {
//   private collection: Collection<WalkInDocument>;

//   constructor(db: Db) {
//     this.collection = db.collection<WalkInDocument>('walkins');
//   }

//   private rank(priority: WalkInPriority) {
//     return priority === 'URGENT' ? 0 : 1;
//   }

//   private async nextTokenNumber(clinicId: string) {
//     const latest = await this.collection
//       .find({ clinicId })
//       .sort({ tokenNumber: -1 })
//       .limit(1)
//       .next();
//     return latest ? latest.tokenNumber + 1 : 1;
//   }

//   private formatToken(n: number) {
//     return `WW-${String(n).padStart(3, '0')}`;
//   }

//   /** ✅ Create new ticket */
//   async create(data: CreateWalkInDTO & { issuedBy: string }): Promise<WalkInTicketDTO> {
//     const tokenNumber = await this.nextTokenNumber(data.clinicId);
//     const priority = data.priority ?? 'STANDARD';
//     const doc: WalkInDocument = {
//       ...data,
//       priority,
//       priorityRank: this.rank(priority),
//       status: 'WAITING',
//       tokenNumber,
//       token: this.formatToken(tokenNumber),
//       issuedAt: new Date(),
//       createdAt: new Date(),
//       updatedAt: new Date(),
//       isRemoved: false,
//     };
//     const res = await this.collection.insertOne(doc);
//     return mapTicket({ _id: res.insertedId, ...doc });
//   }

//   /** ✅ Get all non-removed tickets for a clinic */
//   async findByClinic(clinicId: string): Promise<WalkInTicketDTO[]> {
//     const list = await this.collection
//       .find({ clinicId, isRemoved: { $ne: true } })
//       .sort({ priorityRank: 1, issuedAt: 1 })
//       .toArray();
//     return list.map(mapTicket);
//   }

//   async updateStatus(id: string, next: WalkInStatus): Promise<WalkInTicketDTO | null> {
//   const _id = new ObjectId(id);
//   const current = await this.collection.findOne({ _id });
//   if (!current) return null;

//   const allowed: Record<WalkInStatus, WalkInStatus[]> = {
//     WAITING: ['CALLED', 'NO_SHOW', 'CANCELLED'],
//     CALLED: ['IN_ROOM', 'NO_SHOW', 'CANCELLED'],
//     IN_ROOM: ['COMPLETED', 'NO_SHOW', 'CANCELLED'],
//     COMPLETED: [],
//     NO_SHOW: ['CALLED'], // can be re-called once if front desk decides
//     CANCELLED: [],
//     REMOVED: [],
//   };

//   if (!allowed[current.status]?.includes(next)) {
//     throw new Error(`Invalid transition: ${current.status} → ${next}`);
//   }

//   const now = new Date();

//   //const updates: Partial<WalkInDocument> = { status: next, updatedAt: now };

//   const updates: Partial<WalkInDocument> = {
//   status: next,
//   updatedAt: now,
//   $push: {
//     statusHistory: {
//       from: current.status,
//       to: next,
//       changedAt: now,
//     },
//   },
// };

// const res = await this.collection.findOneAndUpdate(
//   { _id },
//   {
//     $set: {
//       status: next,
//       updatedAt: now,
//       ...(next === 'CALLED' && { calledAt: now }),
//       ...(next === 'IN_ROOM' && { inRoomAt: now }),
//       ...(next === 'COMPLETED' || next === 'NO_SHOW' || next === 'CANCELLED'
//         ? { completedAt: now }
//         : {}),
//     },
//     $push: {
//       statusHistory: {
//         from: current.status,
//         to: next,
//         changedAt: now,
//       },
//     },
//   },
//   { returnDocument: 'after' },
// );


//   if (next === 'CALLED') updates.calledAt = now;
//   if (next === 'IN_ROOM') updates.inRoomAt = now;
//   if (next === 'COMPLETED' || next === 'NO_SHOW' || next === 'CANCELLED') {
//     updates.completedAt = now;
//   }

//   const res = await this.collection.findOneAndUpdate(
//     { _id },
//     { $set: updates },
//     { returnDocument: 'after' },
//   );

//   const updatedDoc = (res as any).value ?? null;
//   return updatedDoc ? mapTicket(updatedDoc) : null;
// }


//   async softRemove(id: string): Promise<boolean> {
//   const res = await this.collection.findOneAndUpdate(
//     { _id: new ObjectId(id) },
//     { $set: { isRemoved: true, updatedAt: new Date() } },
//     { returnDocument: 'after' },
//   );

//   const updatedDoc = (res as any).value ?? null;
//   return !!updatedDoc;
// }

// }


// import type {
//   CreateWalkInDTO,
//   WalkInPriority,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';
// import type { Collection, Db } from 'mongodb';
// import { ObjectId } from 'mongodb';

// interface WalkInDocument extends Omit<WalkInTicketDTO, 'id'> {
//   id?: string;
//   _id?: ObjectId;

//   // internal-only fields
//   isRemoved?: boolean;
//   inRoomAt?: Date | null;
//   cancelledAt?: Date | null;
//   priorityRank?: number;

//   /**
//    * Stored reference to the clinic slot this walk-in occupies.
//    * Mirrors WalkInTicketDTO.slotId.
//    */
//   slotId: string;

//   // Keeps a log of all status changes
//   statusHistory?: {
//     from: WalkInStatus;
//     to: WalkInStatus;
//     changedAt: Date;
//   }[];
// }


// // const mapTicket = (doc: WalkInDocument): WalkInTicketDTO => ({
// //   id: doc._id?.toString() ?? doc.id ?? '',
// //   ...doc,
// // });

// const mapTicket = (doc: WalkInDocument): WalkInTicketDTO => ({
//   id: doc._id?.toHexString() ?? doc.id ?? '',

//   clinicId: doc.clinicId,
//   patientName: doc.patientName,
//   reason: doc.reason,
//   status: doc.status,
//   tokenNumber: doc.tokenNumber,
//   token: doc.token,
//   priority: doc.priority,
//   issuedAt: doc.issuedAt,

//   // NEW
//   slotId: doc.slotId,

//   // Optional fields – include only if they exist in WalkInTicketDTO in @common
//   contactInfo: doc.contactInfo,
//   notes: doc.notes,
//   calledAt: doc.calledAt,
//   completedAt: doc.completedAt,
//   inRoomAt: doc.inRoomAt,
//   cancelledAt: doc.cancelledAt,
//   createdAt: doc.createdAt,
//   updatedAt: doc.updatedAt,
// });


// export class WalkInRepository {
//   private collection: Collection<WalkInDocument>;

//   // constructor(db: Db) {
//   //   this.collection = db.collection<WalkInDocument>('walkins');
//   // }

//   constructor(private db: Db) {
//   this.collection = db.collection<WalkInDocument>('walkins');
// }


//   private rank(priority: WalkInPriority) {
//     return priority === 'URGENT' ? 0 : 1;
//   }

//   private async nextTokenNumber(clinicId: string) {
//     const latest = await this.collection
//       .find({ clinicId })
//       .sort({ tokenNumber: -1 })
//       .limit(1)
//       .next();
//     return latest ? latest.tokenNumber + 1 : 1;
//   }

//   private formatToken(n: number) {
//     return `WW-${String(n).padStart(3, '0')}`;
//   }

//   private async pickNextAvailableSlot(clinicId: string): Promise<string | null> {
//   const clinic = await this.db
//     .collection("clinics")
//     .findOne({ _id: new ObjectId(clinicId) });

//   if (!clinic || !clinic.availableTimeSlots) return null;

//   const next = clinic.availableTimeSlots.find(slot => !slot.isBooked);
//   return next ? next.id : null;
// }


//     /** ✅ Get all non-removed tickets for a clinic */
//   async findByClinic(clinicId: string): Promise<WalkInTicketDTO[]> {
//     const list = await this.collection
//       .find({ clinicId, isRemoved: { $ne: true } })
//       .sort({ priorityRank: 1, issuedAt: 1 })
//       .toArray();

//     return list.map(mapTicket);
//   }


//   /** ✅ Create new ticket */
//   // async create(data: CreateWalkInDTO & { issuedBy: string }): Promise<WalkInTicketDTO> {
//   //   const now = new Date();

//   //   const tokenNumber = await this.nextTokenNumber(data.clinicId);
//   //   const priority = data.priority ?? 'STANDARD';

//   //   const doc: WalkInDocument = {
//   //     ...data,
//   //     //priority,
//   //     priorityRank: this.rank(priority),
//   //     //status: 'WAITING',
//   //     //tokenNumber,
//   //     token: this.formatToken(tokenNumber),
//   //     //issuedAt: new Date(),
//   //     createdAt: new Date(),
//   //     updatedAt: new Date(),
//   //     isRemoved: false,
//   //      clinicId: data.clinicId,
//   //       patientName: data.patientName,
//   //       reason: data.reason,
//   //       status: 'WAITING',
//   //       priority: data.priority ?? 'STANDARD',
//   //       tokenNumber: await this.nextTokenNumber(data.clinicId),
//   //       issuedAt: now,

//   //   // NEW: slot reference (will be required for the logic)
//   //   slotId: data.slotId!, 
//   //     statusHistory: [
//   //       { from: 'WAITING', to: 'WAITING', changedAt: new Date() },
//   //     ],
//   //   };
//   //   const res = await this.collection.insertOne(doc);

//   //   const result = await this.collection.insertOne(doc);
//   //   const saved = await this.collection.findOne({ _id: result.insertedId });
//   //   return mapTicket({ _id: res.insertedId, ...doc });
//   // }

//   // /** ✅ Get all non-removed tickets for a clinic */
//   // async findByClinic(clinicId: string): Promise<WalkInTicketDTO[]> {
//   //   const list = await this.collection
//   //     .find({ clinicId, isRemoved: { $ne: true } })
//   //     .sort({ priorityRank: 1, issuedAt: 1 })
//   //     .toArray();
//   //   return list.map(mapTicket);
//   // }

//   /** ✅ Create new ticket */
// async create(
//   data: CreateWalkInDTO & { issuedBy: string },
// ): Promise<WalkInTicketDTO> {
//   const now = new Date();

//   const tokenNumber = await this.nextTokenNumber(data.clinicId);
//   const priority = data.priority ?? 'STANDARD';

//   const doc: WalkInDocument = {
//     // core fields from DTO
//     clinicId: data.clinicId,
//     patientName: data.patientName,
//     reason: data.reason,
//     status: 'WAITING',
//     priority,
//     tokenNumber,
//     token: this.formatToken(tokenNumber),
//     issuedAt: now,

//     contactInfo: data.contactInfo,
//     notes: data.notes,

//     // NEW: slot reference (we’ll improve how this is set in the next steps)
//    // If the client doesn’t provide slotId,
// // automatically assign next available slot
//     let slotId = data.slotId,

//     if (!slotId) {
//       slotId = await this.pickNextAvailableSlot(data.clinicId);

//       if (!slotId) {
//         throw new Error("No available timeslots for this clinic.");
//       }

//       // Also mark that slot as booked
//       await this.db.collection("clinics").updateOne(
//         { _id: new ObjectId(data.clinicId), "availableTimeSlots.id": slotId },
//         { $set: { "availableTimeSlots.$.isBooked": true } }
//       );
//     }

//     slotId,


//     // meta / audit fields
//     createdAt: now,
//     updatedAt: now,

//     isRemoved: false,
//     priorityRank: this.rank(priority),
//     statusHistory: [
//       {
//         from: 'WAITING',
//         to: 'WAITING',
//         changedAt: now,
//       },
//     ],
//   };

//   const res = await this.collection.insertOne(doc);
//   const saved = await this.collection.findOne({ _id: res.insertedId });

//   return mapTicket(saved as WalkInDocument);
// }



//   async updateStatus(id: string, next: WalkInStatus): Promise<WalkInTicketDTO | null> {
//   const _id = new ObjectId(id);
//   const current = await this.collection.findOne({ _id });
//   if (!current) return null;

//   // ✅ Skip redundant same-state transitions (e.g., CALLED → CALLED)
//   if (current.status === next) {
//     return mapTicket(current); // no-op, do not update or throw
//   }

//   // const allowed: Record<WalkInStatus, WalkInStatus[]> = {
//   //   WAITING: ['CALLED', 'NO_SHOW', 'CANCELLED'],
//   //   CALLED: ['IN_ROOM', 'NO_SHOW', 'CANCELLED'],
//   //   IN_ROOM: ['COMPLETED', 'NO_SHOW', 'CANCELLED'],
//   //   COMPLETED: [],
//   //   NO_SHOW: ['CALLED'], // can be re-called once if front desk decides
//   //   CANCELLED: [],
//   //   REMOVED: [],
//   // };

//   const allowed: Record<WalkInStatus, WalkInStatus[]> = {
//   WAITING: ['CALLED', 'NO_SHOW', 'CANCELLED'],
//   CALLED: ['IN_ROOM', 'NO_SHOW', 'CANCELLED', 'COMPLETED'], // ✅ Added COMPLETED
//   IN_ROOM: ['COMPLETED', 'NO_SHOW', 'CANCELLED'],
//   COMPLETED: [],
//   NO_SHOW: ['CALLED'],
//   CANCELLED: [],
//   REMOVED: [],
// };


//   if (!allowed[current.status]?.includes(next)) {
//     throw new Error(`Invalid transition: ${current.status} → ${next}`);
//   }

//   const now = new Date();

//   const res = await this.collection.findOneAndUpdate(
//     { _id },
//     {
//       $set: {
//         status: next,
//         updatedAt: now,
//         ...(next === 'CALLED' && { calledAt: now }),
//         ...(next === 'IN_ROOM' && { inRoomAt: now }),
//         ...(next === 'COMPLETED' || next === 'NO_SHOW' || next === 'CANCELLED'
//           ? { completedAt: now }
//           : {}),
//       },
//       $push: {
//         statusHistory: {
//           from: current.status,
//           to: next,
//           changedAt: now,
//         },
//       },
//     },
//     { returnDocument: 'after' },
//   );

//   const updatedDoc = (res as any).value ?? null;
//   return updatedDoc ? mapTicket(updatedDoc) : null;
// }


//   // /** ✅ Update status + log history */
//   // async updateStatus(id: string, next: WalkInStatus): Promise<WalkInTicketDTO | null> {
//   //   const _id = new ObjectId(id);
//   //   const current = await this.collection.findOne({ _id });
//   //   if (!current) return null;

//   //   const allowed: Record<WalkInStatus, WalkInStatus[]> = {
//   //     WAITING: ['CALLED', 'NO_SHOW', 'CANCELLED'],
//   //     CALLED: ['IN_ROOM', 'NO_SHOW', 'CANCELLED'],
//   //     IN_ROOM: ['COMPLETED', 'NO_SHOW', 'CANCELLED'],
//   //     COMPLETED: [],
//   //     NO_SHOW: ['CALLED'], // can be re-called once if front desk decides
//   //     CANCELLED: [],
//   //     REMOVED: [],
//   //   };

//   //   if (!allowed[current.status]?.includes(next)) {
//   //     throw new Error(`Invalid transition: ${current.status} → ${next}`);
//   //   }

//   //   const now = new Date();

//   //   const res = await this.collection.findOneAndUpdate(
//   //     { _id },
//   //     {
//   //       $set: {
//   //         status: next,
//   //         updatedAt: now,
//   //         ...(next === 'CALLED' && { calledAt: now }),
//   //         ...(next === 'IN_ROOM' && { inRoomAt: now }),
//   //         ...(next === 'COMPLETED' || next === 'NO_SHOW' || next === 'CANCELLED'
//   //           ? { completedAt: now }
//   //           : {}),
//   //       },
//   //       $push: {
//   //         statusHistory: {
//   //           from: current.status,
//   //           to: next,
//   //           changedAt: now,
//   //         },
//   //       },
//   //     },
//   //     { returnDocument: 'after' },
//   //   );

//   //   const updatedDoc = (res as any).value ?? null;
//   //   return updatedDoc ? mapTicket(updatedDoc) : null;
//   // }

//   /** ✅ Soft remove (hide from active queue) */
//   async softRemove(id: string): Promise<boolean> {
//     const res = await this.collection.findOneAndUpdate(
//       { _id: new ObjectId(id) },
//       { $set: { isRemoved: true, updatedAt: new Date() } },
//       { returnDocument: 'after' },
//     );
//     const updatedDoc = (res as any).value ?? null;
//     return !!updatedDoc;
//   }
// }



//Version #4 :


// import type {
//   CreateWalkInDTO,
//   WalkInPriority,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';
// import type { Collection, Db } from 'mongodb';
// import { ObjectId } from 'mongodb';

// interface WalkInDocument extends Omit<WalkInTicketDTO, 'id'> {
//   id?: string;
//   _id?: ObjectId;

//   // internal-only fields
//   isRemoved?: boolean;
//   inRoomAt?: Date | null;
//   cancelledAt?: Date | null;
//   priorityRank?: number;

//   /**
//    * Stored reference to the clinic slot this walk-in occupies.
//    * Mirrors WalkInTicketDTO.slotId.
//    */
//   slotId: string;

//   // Keeps a log of all status changes
//   statusHistory?: {
//     from: WalkInStatus;
//     to: WalkInStatus;
//     changedAt: Date;
//   }[];
// }

// const mapTicket = (doc: WalkInDocument): WalkInTicketDTO => ({
//   id: doc._id?.toHexString() ?? doc.id ?? '',

//   clinicId: doc.clinicId,
//   patientName: doc.patientName,
//   reason: doc.reason,
//   status: doc.status,
//   tokenNumber: doc.tokenNumber,
//   token: doc.token,
//   priority: doc.priority,
//   issuedAt: doc.issuedAt,

//   slotId: doc.slotId,

//   contactInfo: doc.contactInfo,
//   notes: doc.notes,
//   calledAt: doc.calledAt,
//   completedAt: doc.completedAt,
//   inRoomAt: doc.inRoomAt,
//   cancelledAt: doc.cancelledAt,
//   createdAt: doc.createdAt,
//   updatedAt: doc.updatedAt,
// });

// // shape of clinics we care about for slots
// interface ClinicDocWithSlots {
//   _id: string;
//   metadata?: {
//     availableTimeSlots?: {
//       date: string;
//       time: string;
//       isAvailable: boolean;
//     }[] | null;
//   };
// }

// export class WalkInRepository {
//   private collection: Collection<WalkInDocument>;

//   constructor(private db: Db) {
//     this.collection = db.collection<WalkInDocument>('walkins');
//   }

//   private rank(priority: WalkInPriority) {
//     return priority === 'URGENT' ? 0 : 1;
//   }

//   private async nextTokenNumber(clinicId: string) {
//     const latest = await this.collection
//       .find({ clinicId })
//       .sort({ tokenNumber: -1 })
//       .limit(1)
//       .next();
//     return latest ? latest.tokenNumber + 1 : 1;
//   }

//   private formatToken(n: number) {
//     return `WW-${String(n).padStart(3, '0')}`;
//   }
  

//    /** Pick the next *available* slot from clinic.metadata.availableTimeSlots */
// private async pickNextAvailableSlot(clinicId: string): Promise<string | null> {
//   const clinicsColl = this.db.collection<ClinicDocWithSlots>('clinics');

//   // Clinics use string _id (their code), *not* ObjectId
//   const clinic = await clinicsColl.findOne({ _id: clinicId });

//   const slots = clinic?.metadata?.availableTimeSlots;
//   if (!Array.isArray(slots) || slots.length === 0) return null;

//   // first slot where isAvailable is not explicitly false
//   const next = slots.find((slot) => slot.isAvailable !== false);
//   if (!next) return null;

//   const slotId = `${next.date}T${next.time}`;

//   // Mark that specific slot as no longer available
//   await clinicsColl.updateOne(
//     {
//       _id: clinicId,
//       'metadata.availableTimeSlots.date': next.date,
//       'metadata.availableTimeSlots.time': next.time,
//     },
//     {
//       $set: { 'metadata.availableTimeSlots.$.isAvailable': false },
//     },
//   );

//   return slotId;
// }


//   /** ✅ Get all non-removed tickets for a clinic */
//   async findByClinic(clinicId: string): Promise<WalkInTicketDTO[]> {
//     const list = await this.collection
//       .find({ clinicId, isRemoved: { $ne: true } })
//       .sort({ priorityRank: 1, issuedAt: 1 })
//       .toArray();

//     return list.map(mapTicket);
//   }

//   /** ✅ Create new ticket (ensuring it has a slotId) */
//   async create(
//     data: CreateWalkInDTO & { issuedBy: string },
//   ): Promise<WalkInTicketDTO> {
//     const now = new Date();

//     const tokenNumber = await this.nextTokenNumber(data.clinicId);
//     const priority = data.priority ?? 'STANDARD';

//     // 1) decide slotId
//     let slotId = data.slotId ?? null;

//     if (!slotId) {
//       slotId = await this.pickNextAvailableSlot(data.clinicId);
//       if (!slotId) {
//         throw new Error('No available time slots for this clinic.');
//       }
//     }

//     // 2) build document
//     const doc: WalkInDocument = {
//       clinicId: data.clinicId,
//       patientName: data.patientName,
//       reason: data.reason,
//       status: 'WAITING',
//       priority,
//       tokenNumber,
//       token: this.formatToken(tokenNumber),
//       issuedAt: now,

//       contactInfo: data.contactInfo,
//       notes: data.notes,

//       slotId: slotId, // non-null now

//       createdAt: now,
//       updatedAt: now,

//       isRemoved: false,
//       priorityRank: this.rank(priority),
//       statusHistory: [
//         {
//           from: 'WAITING',
//           to: 'WAITING',
//           changedAt: now,
//         },
//       ],
//     };

//     const res = await this.collection.insertOne(doc);
//     const saved = await this.collection.findOne({ _id: res.insertedId });

//     return mapTicket(saved as WalkInDocument);
//   }

//   async updateStatus(id: string, next: WalkInStatus): Promise<WalkInTicketDTO | null> {
//   const _id = new ObjectId(id);
//   const current = await this.collection.findOne({ _id });
//   if (!current) return null;

//   if (current.status === next) {
//     return mapTicket(current); // no-op
//   }

//   const allowed: Record<WalkInStatus, WalkInStatus[]> = {
//     WAITING: ['CALLED', 'NO_SHOW', 'CANCELLED'],
//     CALLED: ['IN_ROOM', 'NO_SHOW', 'CANCELLED', 'COMPLETED'],
//     IN_ROOM: ['COMPLETED', 'NO_SHOW', 'CANCELLED'],
//     COMPLETED: [],
//     NO_SHOW: ['CALLED'],
//     CANCELLED: [],
//     REMOVED: [],
//   };

//   if (!allowed[current.status]?.includes(next)) {
//     throw new Error(`Invalid transition: ${current.status} → ${next}`);
//   }

//   const now = new Date();

//   const res = await this.collection.findOneAndUpdate(
//     { _id },
//     {
//       $set: {
//         status: next,
//         updatedAt: now,
//         ...(next === 'CALLED' && { calledAt: now }),
//         ...(next === 'IN_ROOM' && { inRoomAt: now }),
//         ...(next === 'COMPLETED' || next === 'NO_SHOW' || next === 'CANCELLED'
//           ? { completedAt: now }
//           : {}),
//       },
//       $push: {
//         statusHistory: {
//           from: current.status,
//           to: next,
//           changedAt: now,
//         },
//       },
//     },
//     { returnDocument: 'after' },
//   );

//   const updatedDoc = (res as any).value ?? null;
//   if (!updatedDoc) return null;

//   // 👇 POLISH: free the clinic slot on CANCELLED or NO_SHOW
//   if ((next === 'CANCELLED' || next === 'NO_SHOW') && current.slotId) {
//     const pieces = splitSlotId(current.slotId);
//     if (pieces) {
//       const clinicsColl = this.db.collection<ClinicDocWithSlots>('clinics');
//       await clinicsColl.updateOne(
//         {
//           _id: current.clinicId,
//           'metadata.availableTimeSlots.date': pieces.date,
//           'metadata.availableTimeSlots.time': pieces.time,
//         },
//         {
//           $set: { 'metadata.availableTimeSlots.$.isAvailable': true },
//         },
//       );
//     }
//   }

//   return mapTicket(updatedDoc);
// }




//   /** ✅ Soft remove (hide from active queue) */
//   async softRemove(id: string): Promise<boolean> {
//     const res = await this.collection.findOneAndUpdate(
//       { _id: new ObjectId(id) },
//       { $set: { isRemoved: true, updatedAt: new Date() } },
//       { returnDocument: 'after' },
//     );
//     const updatedDoc = (res as any).value ?? null;
//     return !!updatedDoc;
//   }
// }



//Version #5:

import type {
  CreateWalkInDTO,
  WalkInPriority,
  WalkInStatus,
  WalkInTicketDTO,
} from '@walkinwatch/common/types';
import type { Collection, Db } from 'mongodb';
import { ObjectId } from 'mongodb';

import { tokenFlowHub } from '../realtime/tokenFlowHub';

interface WalkInDocument extends Omit<WalkInTicketDTO, 'id'> {
  id?: string;
  _id?: ObjectId;

   // NEW (required for Step 1)
  sourceType: 'WALK_IN' | 'APPOINTMENT';
  appointmentId?: string;

  // internal-only fields
  isRemoved?: boolean;
  inRoomAt?: Date | null;
  cancelledAt?: Date | null;
  priorityRank?: number;

  /**
   * Stored reference to the clinic slot this walk-in occupies.
   * Mirrors WalkInTicketDTO.slotId.
   */
  slotId: string;

  // Keeps a log of all status changes
  statusHistory?: {
    from: WalkInStatus;
    to: WalkInStatus;
    changedAt: Date;
  }[];
}

type CreateQueueEntryDTO =
  | (CreateWalkInDTO & { issuedBy: string })
  | {
      issuedBy: string;
      sourceType: "APPOINTMENT";
      appointmentId: string;
      clinicId: string;
      patientName: string;
      reason: string;
      priority?: WalkInPriority;
      slotId: string;
      contactInfo?: string;
      notes?: string;
    };

const mapTicket = (doc: WalkInDocument): WalkInTicketDTO => ({
  id: doc._id?.toHexString() ?? doc.id ?? '',

  clinicId: doc.clinicId,
  patientName: doc.patientName,
  reason: doc.reason,
  status: doc.status,
  tokenNumber: doc.tokenNumber,
  token: doc.token,
  priority: doc.priority,
  issuedAt: doc.issuedAt,

  slotId: doc.slotId,

   // 🔥 NEW
  sourceType: doc.sourceType,
  appointmentId: doc.appointmentId,

  contactInfo: doc.contactInfo,
  notes: doc.notes,
  calledAt: doc.calledAt,
  completedAt: doc.completedAt,
  inRoomAt: doc.inRoomAt,
  cancelledAt: doc.cancelledAt,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

// shape of clinics we care about for slots
interface ClinicDocWithSlots {
  _id: string | ObjectId;
  metadata?: {
    availableTimeSlots?: {
      date: string;
      time: string;
      isAvailable: boolean;
    }[] | null;
  };
}

function splitSlotId(
  slotId: string,
): { date: string; time: string } | null {
  // Expecting something like "2025-01-20T09:30"
  if (!slotId) return null;

  const [date, time] = slotId.split('T');
  if (!date || !time) {
    return null;
  }

  return { date, time };
}


export class WalkInRepository {
  private collection: Collection<WalkInDocument>;

  constructor(private db: Db) {
    this.collection = db.collection<WalkInDocument>('walkins');
  }

  private rank(priority: WalkInPriority) {
    return priority === 'URGENT' ? 0 : 1;
  }

  private async nextTokenNumber(clinicId: string) {
    const latest = await this.collection
      .find({ clinicId })
      .sort({ tokenNumber: -1 })
      .limit(1)
      .next();
    return latest ? latest.tokenNumber + 1 : 1;
  }

  private formatToken(n: number) {
    return `WW-${String(n).padStart(3, '0')}`;
  }

  /** Pick the next *available* slot from clinic.metadata.availableTimeSlots */
  private async pickNextAvailableSlot(
    clinicId: string,
  ): Promise<string | null> {
    const clinicsColl = this.db.collection<ClinicDocWithSlots>('clinics');

    // Clinics use string _id (their code) in your seed data
    const clinic = await clinicsColl.findOne({ _id: clinicId });

    const slots = clinic?.metadata?.availableTimeSlots;
    if (!Array.isArray(slots) || slots.length === 0) return null;

    // first slot where isAvailable is not explicitly false
    const next = slots.find((slot) => slot.isAvailable !== false);
    if (!next) return null;

    const slotId = `${next.date}T${next.time}`;

    // Mark that specific slot as no longer available
    await clinicsColl.updateOne(
      {
        _id: clinicId,
        'metadata.availableTimeSlots.date': next.date,
        'metadata.availableTimeSlots.time': next.time,
      },
      {
        $set: { 'metadata.availableTimeSlots.$.isAvailable': false },
      },
    );

    return slotId;
  }

  /** ✅ Get all non-removed tickets for a clinic */
  async findByClinic(clinicId: string): Promise<WalkInTicketDTO[]> {
    const list = await this.collection
      .find({ clinicId, isRemoved: { $ne: true } })
      .sort({ priorityRank: 1, issuedAt: 1 })
      .toArray();

    return list.map(mapTicket);
  }

  async create(data: any): Promise<WalkInTicketDTO> {
  const now = new Date();

  const tokenNumber = await this.nextTokenNumber(data.clinicId);
  const priority = data.priority ?? "STANDARD";

  // 1) resolve slotId
  let slotId: string | null = data.slotId ?? null;

  if (!slotId) {
    slotId = await this.pickNextAvailableSlot(data.clinicId);
    if (!slotId) {
      throw new Error("No available time slots for this clinic.");
    }
  }

  // 2) document
  const doc: WalkInDocument = {
    clinicId: data.clinicId,
    patientName: data.patientName,
    reason: data.reason,
    status: "WAITING",
    priority,
    tokenNumber,
    token: this.formatToken(tokenNumber),
    issuedAt: now,

    // 🔥 Supports both WALK_IN + APPOINTMENT
    sourceType: data.sourceType ?? "WALK_IN",
    appointmentId: data.appointmentId ?? undefined,

    contactInfo: data.contactInfo,
    notes: data.notes,

    slotId: slotId,

    createdAt: now,
    updatedAt: now,

    isRemoved: false,
    priorityRank: this.rank(priority),
    statusHistory: [
      {
        from: "WAITING",
        to: "WAITING",
        changedAt: now,
      },
    ],
  };

  const res = await this.collection.insertOne(doc);
  const saved = await this.collection.findOne({ _id: res.insertedId });

  // return mapTicket(saved as WalkInDocument);
  const ticket = mapTicket(saved as WalkInDocument);

      // 🔥 Broadcast new token created
      tokenFlowHub.broadcast({
        type: 'TOKEN_CREATED',
        clinicId: ticket.clinicId,
        payload: ticket,
      });

      return ticket;

}

  
  // /** ✅ Create new ticket (ensuring it has a slotId) */
  // async create(
  //   data: CreateWalkInDTO & { issuedBy: string },
  // ): Promise<WalkInTicketDTO> {
  //   const now = new Date();

  //   const tokenNumber = await this.nextTokenNumber(data.clinicId);
  //   const priority = data.priority ?? 'STANDARD';

  //   // 1) decide slotId
  //   let slotId: string | null = data.slotId ?? null;

  //   if (!slotId) {
  //     slotId = await this.pickNextAvailableSlot(data.clinicId);
  //     if (!slotId) {
  //       throw new Error('No available time slots for this clinic.');
  //     }
  //   }

  //   // 2) build document
  //   const doc: WalkInDocument = {
  //     clinicId: data.clinicId,
  //     patientName: data.patientName,
  //     reason: data.reason,
  //     status: 'WAITING',
  //     priority,
  //     tokenNumber,
  //     token: this.formatToken(tokenNumber),
  //     issuedAt: now,
  //     // 🔥 SUPPORT BOTH WALK-IN & APPOINTMENT
  //       sourceType: data.sourceType ?? 'WALK_IN',
  //       appointmentId: data.appointmentId ?? undefined,

  //       contactInfo: data.contactInfo,
  //       notes: data.notes,

  //       slotId: slotId,


  //     // contactInfo: data.contactInfo,
  //     // notes: data.notes,

  //   //  slotId: slotId,

  //     createdAt: now,
  //     updatedAt: now,
   
  //     // appointmentId: undefined,

  //     isRemoved: false,
  //     priorityRank: this.rank(priority),
  //     statusHistory: [
  //       {
  //         from: 'WAITING',
  //         to: 'WAITING',
  //         changedAt: now,
  //       },
  //     ],
  //   };

  //   const res = await this.collection.insertOne(doc);
  //   const saved = await this.collection.findOne({ _id: res.insertedId });

  //   return mapTicket(saved as WalkInDocument);
  // }

  /** ✅ Update status + free slot for cancelled / no-show */
  async updateStatus(
    id: string,
    next: WalkInStatus,
  ): Promise<WalkInTicketDTO | null> {
    const _id = new ObjectId(id);
    const current = await this.collection.findOne({ _id });
    if (!current) return null;

    // no-op if same status
    if (current.status === next) {
      return mapTicket(current);
    }

    const allowed: Record<WalkInStatus, WalkInStatus[]> = {
      WAITING: ['CALLED', 'NO_SHOW', 'CANCELLED'],
      CALLED: ['IN_ROOM', 'NO_SHOW', 'CANCELLED', 'COMPLETED'],
      IN_ROOM: ['COMPLETED', 'NO_SHOW', 'CANCELLED'],
      COMPLETED: [],
      NO_SHOW: ['CALLED'],
      CANCELLED: [],
      REMOVED: [],
    };

    if (!allowed[current.status]?.includes(next)) {
      throw new Error(`Invalid transition: ${current.status} → ${next}`);
    }

    const now = new Date();

    const res = await this.collection.findOneAndUpdate(
      { _id },
      {
        $set: {
          status: next,
          updatedAt: now,
          ...(next === 'CALLED' && { calledAt: now }),
          ...(next === 'IN_ROOM' && { inRoomAt: now }),
          ...(next === 'COMPLETED' ||
          next === 'NO_SHOW' ||
          next === 'CANCELLED'
            ? { completedAt: now }
            : {}),
        },
        $push: {
          statusHistory: {
            from: current.status,
            to: next,
            changedAt: now,
          },
        },
      },
      { returnDocument: 'after' },
    );

    const updatedDoc = (res as any).value ?? null;
    if (!updatedDoc) return null;

        // 🔥 BROADCAST a real-time update for all clients
      tokenFlowHub.broadcast({
        type: 'TOKEN_UPDATED',
        clinicId: updatedDoc.clinicId,
        payload: mapTicket(updatedDoc),
      });

    // Free the clinic slot on CANCELLED or NO_SHOW
    if ((next === 'CANCELLED' || next === 'NO_SHOW') && current.slotId) {
      const pieces = splitSlotId(current.slotId);
      if (pieces) {
        const clinicsColl = this.db.collection<ClinicDocWithSlots>('clinics');
        await clinicsColl.updateOne(
          {
            _id: current.clinicId,
            'metadata.availableTimeSlots.date': pieces.date,
            'metadata.availableTimeSlots.time': pieces.time,
          },
          {
            $set: { 'metadata.availableTimeSlots.$.isAvailable': true },
          },
        );
      }
    }
    return mapTicket(updatedDoc);
  }

  /** Get a single ticket by ID (non-removed) */
  async findById(id: string): Promise<WalkInTicketDTO | null> {
    const _id = new ObjectId(id);
    const doc = await this.collection.findOne({ _id, isRemoved: { $ne: true } });
    return doc ? mapTicket(doc) : null;
  }

  /** ✅ Soft remove (hide from active queue) */
  async softRemove(id: string): Promise<boolean> {
    const res = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { isRemoved: true, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
    const updatedDoc = (res as any).value ?? null;
    return !!updatedDoc;
  }

      async updateFlags(id: string, flags: Partial<{ 
          notifiedNearFront: boolean;
          notifiedReady: boolean;
        }>) {
          await this.collection.updateOne(
            { id },
            { $set: flags }
          );
        }
}
