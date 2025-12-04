// import type {
//   CreateWalkInDTO,
//   WalkInPriority,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from "@walkinwatch/common/types";
// import type { Collection, Db } from "mongodb";
// import { ObjectId } from "mongodb";

// import { tokenFlowHub } from "../realtime/tokenFlowHub";
// import { NotificationService } from "../services/notificationService";

// const notifier = new NotificationService();

// /**
//  * Mongo document for a walk-in / queue entry.
//  * Mirrors WalkInTicketDTO plus some internal fields.
//  */
// interface WalkInDocument extends Omit<WalkInTicketDTO, "id"> {
//   id?: string;
//   _id?: ObjectId;

//   // Source linkage
//   sourceType: "WALK_IN" | "APPOINTMENT";
//   appointmentId?: string;

//   // Internal flags
//   isRemoved?: boolean;
//   inRoomAt?: Date | null;
//   cancelledAt?: Date | null;
//   priorityRank?: number;

//   /**
//    * Stored reference to the clinic time slot this walk-in occupies.
//    * Mirrors WalkInTicketDTO.slotId.
//    */
//   slotId: string | null;

//   notifiedNearFront?: boolean;
//   notifiedCalled?: boolean;

//   // Keeps a log of all status changes
//   statusHistory?: {
//     from: WalkInStatus;
//     to: WalkInStatus;
//     changedAt: Date;
//   }[];
// }

// /**
//  * Payload accepted by the repository:
//  *  - plain walk-ins (CreateWalkInDTO + issuedBy)
//  *  - appointment-backed queue entries (must include slotId)
//  */
// type CreateQueueEntryDTO =
//   | (CreateWalkInDTO & { issuedBy: string })
//   | {
//       issuedBy: string;
//       sourceType: "APPOINTMENT";
//       appointmentId: string;
//       clinicId: string;
//       patientName: string;
//       reason: string;
//       priority?: WalkInPriority;
//       slotId: string;
//       contactInfo?: string;
//       notes?: string;
//     };

// /**
//  * Maps a Mongo document to the public DTO.
//  */
// const mapTicket = (doc: WalkInDocument): WalkInTicketDTO => ({
//   id: doc._id?.toHexString() ?? doc.id ?? "",

//   clinicId: doc.clinicId,
//   patientName: doc.patientName,
//   reason: doc.reason,
//   status: doc.status,
//   tokenNumber: doc.tokenNumber,
//   token: doc.token,
//   priority: doc.priority,
//   issuedAt: doc.issuedAt,

//   slotId: doc.slotId ?? null,
//   sourceType: doc.sourceType,
//   appointmentId: doc.appointmentId,

//   contactInfo: doc.contactInfo,
//   notes: doc.notes,
//   calledAt: doc.calledAt,
//   completedAt: doc.completedAt,
//   inRoomAt: doc.inRoomAt,
//   cancelledAt: doc.cancelledAt,
//   createdAt: doc.createdAt,
//   updatedAt: doc.updatedAt,
// });

// interface ClinicDocWithSlots {
//   _id: string | ObjectId;
//   metadata?: {
//     availableTimeSlots?: {
//       date: string;
//       time: string;
//       isAvailable: boolean;
//     }[] | null;
//   };
// }

// function splitSlotId(slotId: string): { date: string; time: string } | null {
//   if (!slotId) return null;
//   const [date, time] = slotId.split("T");
//   return date && time ? { date, time } : null;
// }

// export class WalkInRepository {
//   private collection: Collection<WalkInDocument>;

//   constructor(private db: Db) {
//     this.collection = db.collection<WalkInDocument>("walkins");
//   }

//   // --------------------------------------------------
//   // Helpers
//   // --------------------------------------------------

//   private rank(priority: WalkInPriority) {
//     return priority === "URGENT" ? 0 : 1;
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
//     return `WW-${String(n).padStart(3, "0")}`;
//   }

//   /**
//    * Pick the next available slot from clinic.metadata.availableTimeSlots.
//    * Used ONLY for appointment-backed entries.
//    */
//   private async pickNextAvailableSlot(
//     clinicId: string,
//   ): Promise<string | null> {
//     const clinicsColl = this.db.collection<ClinicDocWithSlots>("clinics");

//     const clinic = await clinicsColl.findOne({ _id: clinicId });
//     const slots = clinic?.metadata?.availableTimeSlots;
//     if (!Array.isArray(slots) || slots.length === 0) return null;

//     const next = slots.find((slot) => slot.isAvailable !== false);
//     if (!next) return null;

//     await clinicsColl.updateOne(
//       {
//         _id: clinicId,
//         "metadata.availableTimeSlots.date": next.date,
//         "metadata.availableTimeSlots.time": next.time,
//       },
//       {
//         $set: { "metadata.availableTimeSlots.$.isAvailable": false },
//       },
//     );

//     return `${next.date}T${next.time}`;
//   }

//   // --------------------------------------------------
//   // Queries
//   // --------------------------------------------------

//   /** Lookup for patient-facing tracking */
//   async findByPublicId(publicId: string) {
//     return this.collection.findOne({ publicTrackingId: publicId });
//   }

//   /** All active tickets for a clinic */
//   async findByClinic(clinicId: string): Promise<WalkInTicketDTO[]> {
//     const list = await this.collection
//       .find({ clinicId, isRemoved: { $ne: true } })
//       .sort({ priorityRank: 1, issuedAt: 1 })
//       .toArray();

//     return list.map(mapTicket);
//   }

//   /** Get a single ticket by ID (non-removed) */
//   async findById(id: string): Promise<WalkInTicketDTO | null> {
//     const _id = new ObjectId(id);
//     const doc = await this.collection.findOne({
//       _id,
//       isRemoved: { $ne: true },
//     });
//     return doc ? mapTicket(doc) : null;
//   }

//   // --------------------------------------------------
//   // Mutations
//   // --------------------------------------------------

//   /**
//    * Create a new walk-in (or appointment-backed) token.
//    *
//    * 🔹 Pure WALK_IN:
//    *      - NO schedule required
//    *      - slotId will be null
//    *
//    * 🔹 APPOINTMENT:
//    *      - requires an available slot (data.slotId or pickNextAvailableSlot)
//    */
//   async create(data: CreateQueueEntryDTO): Promise<WalkInTicketDTO> {
//     const now = new Date();
//     const priority: WalkInPriority = data.priority ?? "STANDARD";

//     const isAppointmentBacked = data.sourceType === "APPOINTMENT";

//     let slotId: string | null = (data as any).slotId ?? null;

//     if (isAppointmentBacked) {
//       // For appointment-backed entries we still enforce a slot.
//       if (!slotId) {
//         slotId = await this.pickNextAvailableSlot(data.clinicId);
//         if (!slotId) {
//           throw new Error("No available time slots for this clinic.");
//         }
//       }
//     } else {
//       // Pure walk-in: we do NOT require schedule/slots.
//       // Slot can stay null and ETA logic will still work using issuedAt.
//       slotId = slotId ?? null;
//     }

//     const tokenNumber = await this.nextTokenNumber(data.clinicId);

//     const doc: WalkInDocument = {
//       clinicId: data.clinicId,
//       patientName: data.patientName,
//       reason: data.reason,
//       status: "WAITING",
//       priority,
//       tokenNumber,
//       token: this.formatToken(tokenNumber),
//       issuedAt: now,

//       publicTrackingId: new ObjectId().toHexString(), 

//       sourceType: (data as any).sourceType ?? "WALK_IN",
//       appointmentId: (data as any).appointmentId,

//       contactInfo: (data as any).contactInfo,
//       notes: (data as any).notes,

//       slotId,

//       createdAt: now,
//       updatedAt: now,

//       isRemoved: false,
//       priorityRank: this.rank(priority),

//       notifiedNearFront: false,
//       notifiedCalled: false,

//       statusHistory: [
//         {
//           from: "WAITING",
//           to: "WAITING",
//           changedAt: now,
//         },
//       ],
//     };

//     const res = await this.collection.insertOne(doc);
//     const saved = await this.collection.findOne({ _id: res.insertedId });
//     const ticket = mapTicket(saved as WalkInDocument);

//     // Broadcast new token
//     try {
//       tokenFlowHub.broadcast({
//         type: "TOKEN_CREATED",
//         clinicId: ticket.clinicId,
//         payload: ticket,
//       });
//     } catch (err) {
//       // eslint-disable-next-line no-console
//       console.error("TOKEN_CREATED broadcast failed:", err);
//     }
//     // ⭐ Recompute wait times after removal
//       if ((this as any).waitTimeService) {
//         await (this as any).waitTimeService.recomputeForClinic(t.clinicId);
//       }

//     return ticket;
//   }

//   /** Update status, manage slots, and send notifications */
//   async updateStatus(
//     id: string,
//     next: WalkInStatus,
//   ): Promise<WalkInTicketDTO | null> {
//     const _id = new ObjectId(id);
//     const current = await this.collection.findOne({ _id });
//     if (!current) return null;

//     // no-op
//     if (current.status === next) {
//       return mapTicket(current);
//     }

//     const allowed: Record<WalkInStatus, WalkInStatus[]> = {
//       WAITING: ["CALLED", "NO_SHOW", "CANCELLED"],
//       CALLED: ["IN_ROOM", "NO_SHOW", "CANCELLED", "COMPLETED"],
//       IN_ROOM: ["COMPLETED", "NO_SHOW", "CANCELLED"],
//       COMPLETED: [],
//       NO_SHOW: ["CALLED"],
//       CANCELLED: [],
//       REMOVED: [],
//     };

//     if (!allowed[current.status]?.includes(next)) {
//       throw new Error(`Invalid transition: ${current.status} → ${next}`);
//     }

//     const now = new Date();

//     const res = await this.collection.findOneAndUpdate(
//       { _id },
//       {
//         $set: {
//           status: next,
//           updatedAt: now,
//           ...(next === "CALLED" && { calledAt: now }),
//           ...(next === "IN_ROOM" && { inRoomAt: now }),
//           ...(next === "COMPLETED" ||
//           next === "NO_SHOW" ||
//           next === "CANCELLED"
//             ? { completedAt: now }
//             : {}),
//         },
//         $push: {
//           statusHistory: {
//             from: current.status,
//             to: next,
//             changedAt: now,
//           },
//         },
//       },
//       { returnDocument: "after" },
//     );

//     const updatedDoc = (res as any).value ?? null;
//     if (!updatedDoc) return null;

//     // Broadcast update
//     try {
//       tokenFlowHub.broadcast({
//         type: "TOKEN_UPDATED",
//         clinicId: updatedDoc.clinicId,
//         payload: mapTicket(updatedDoc),
//       });
//     } catch (err) {
//       // eslint-disable-next-line no-console
//       console.error("TOKEN_UPDATED broadcast failed:", err);
//     }

//     // Free the clinic slot on CANCELLED or NO_SHOW (appointment-backed only)
//     if ((next === "CANCELLED" || next === "NO_SHOW") && current.slotId) {
//       const pieces = splitSlotId(current.slotId);
//       if (pieces) {
//         const clinicsColl = this.db.collection<ClinicDocWithSlots>("clinics");
//         await clinicsColl.updateOne(
//           {
//             _id: current.clinicId,
//             "metadata.availableTimeSlots.date": pieces.date,
//             "metadata.availableTimeSlots.time": pieces.time,
//           },
//           {
//             $set: { "metadata.availableTimeSlots.$.isAvailable": true },
//           },
//         );
//       }
//     }

//     // Step 8 — send “You have been called return to clinic” once
//     if (next === "CALLED" && !current.notifiedCalled && current.contactInfo) {
//       try {
//         const msg = `You have been called. Please return to clinic ${current.clinicId} now.`;
//         await notifier.sendSMS(current.contactInfo, msg);
//         await this.collection.updateOne(
//           { _id },
//           { $set: { notifiedCalled: true } },
//         );
//       } catch (err) {
//         // eslint-disable-next-line no-console
//         console.error("Failed to send CALLED SMS:", err);
//       }
//     }

//     return mapTicket(updatedDoc);
//   }

//   /** Soft remove */
//   async softRemove(id: string): Promise<boolean> {
//     const res = await this.collection.findOneAndUpdate(
//       { _id: new ObjectId(id) },
//       { $set: { isRemoved: true, updatedAt: new Date() } },
//       { returnDocument: "after" },
//     );
//     const updatedDoc = (res as any).value ?? null;
//     return !!updatedDoc;
//   }

//   async updateFlags(
//     id: string,
//     flags: Partial<{
//       notifiedNearFront: boolean;
//       notifiedReady: boolean;
//     }>,
//   ) {
//     await this.collection.updateOne(
//       { _id: new ObjectId(id) },
//       { $set: flags },
//     );
//   }
//   /** Remove all walk-ins older than N hours */
//   /** Remove all walk-ins older than N hours */
//   async cleanupOldWalkIns(hours = 10): Promise<number> {
//     const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);

//     const oldTickets = await this.collection
//       .find({
//         issuedAt: { $lt: cutoff },
//         isRemoved: { $ne: true },
//       })
//       .toArray();

//     if (oldTickets.length === 0) return 0;

//     const clinicsColl = this.db.collection<ClinicDocWithSlots>("clinics");

//     for (const t of oldTickets) {
//       // 1. Soft remove
//       await this.collection.updateOne(
//         { _id: t._id },
//         {
//           $set: {
//             isRemoved: true,
//             updatedAt: new Date(),
//           },
//         },
//       );

//       // 2. Free slot (if this entry actually had one)
//       if (t.slotId) {
//         const parts = t.slotId.split("T");
//         if (parts.length === 2) {
//           await clinicsColl.updateOne(
//             {
//               _id: t.clinicId,
//               "metadata.availableTimeSlots.date": parts[0],
//               "metadata.availableTimeSlots.time": parts[1],
//             },
//             { $set: { "metadata.availableTimeSlots.$.isAvailable": true } },
//           );
//         }
//       }

//       // 3. Broadcast as TOKEN_DELETED (existing TokenFlowEventType)
//       try {
//         tokenFlowHub.broadcast({
//           type: "TOKEN_DELETED",
//           clinicId: t.clinicId,
//           payload: { id: t._id!.toHexString() },
//         });
//       } catch {
//         // swallow WS errors – cleanup must still succeed
//       }
//     }

//     return oldTickets.length;
//   }


// }

//Version #2:

// import type {
//   CreateWalkInDTO,
//   WalkInPriority,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from "@walkinwatch/common/types";
// import type { Collection, Db } from "mongodb";
// import { ObjectId } from "mongodb";

// import { tokenFlowHub } from "../realtime/tokenFlowHub";
// import { NotificationService } from "../services/notificationService";

// const notifier = new NotificationService();

// /**
//  * Mongo document for a walk-in / queue entry.
//  * Mirrors WalkInTicketDTO plus some internal fields.
//  */
// interface WalkInDocument extends Omit<WalkInTicketDTO, "id"> {
//   id?: string;
//   _id?: ObjectId;

//   // Public tracking link (patient-side)
//   publicTrackingId?: string;

//   // Source linkage
//   sourceType: "WALK_IN" | "APPOINTMENT";
//   appointmentId?: string;

//   // Internal flags
//   isRemoved?: boolean;
//   inRoomAt?: Date | null;
//   cancelledAt?: Date | null;
//   priorityRank?: number;

//   /**
//    * Stored reference to the clinic time slot this walk-in occupies.
//    * Mirrors WalkInTicketDTO.slotId.
//    */
//   slotId: string | null;

//   notifiedNearFront?: boolean;
//   notifiedCalled?: boolean;

//   // Keeps a log of all status changes
//   statusHistory?: {
//     from: WalkInStatus;
//     to: WalkInStatus;
//     changedAt: Date;
//   }[];
// }

// /**
//  * Payload accepted by the repository:
//  *  - plain walk-ins (CreateWalkInDTO + issuedBy)
//  *  - appointment-backed queue entries (must include slotId)
//  */
// type CreateQueueEntryDTO =
//   | (CreateWalkInDTO & { issuedBy: string })
//   | {
//       issuedBy: string;
//       sourceType: "APPOINTMENT";
//       appointmentId: string;
//       clinicId: string;
//       patientName: string;
//       reason: string;
//       priority?: WalkInPriority;
//       slotId: string;
//       contactInfo?: string;
//       notes?: string;
//     };

// /**
//  * Maps a Mongo document to the public DTO.
//  */
// const mapTicket = (doc: WalkInDocument): WalkInTicketDTO => ({
//   id: doc._id?.toHexString() ?? doc.id ?? "",

//   clinicId: doc.clinicId,
//   patientName: doc.patientName,
//   reason: doc.reason,
//   status: doc.status,
//   tokenNumber: doc.tokenNumber,
//   token: doc.token,
//   priority: doc.priority,
//   issuedAt: doc.issuedAt,

//   slotId: doc.slotId ?? null,
//   sourceType: doc.sourceType,
//   appointmentId: doc.appointmentId,

//   contactInfo: doc.contactInfo,
//   notes: doc.notes,
//   calledAt: doc.calledAt,
//   completedAt: doc.completedAt,
//   inRoomAt: doc.inRoomAt,
//   cancelledAt: doc.cancelledAt,
//   createdAt: doc.createdAt,
//   updatedAt: doc.updatedAt,
// });

// interface ClinicDocWithSlots {
//   _id: string | ObjectId;
//   metadata?: {
//     availableTimeSlots?: {
//       date: string;
//       time: string;
//       isAvailable: boolean;
//     }[] | null;
//   };
// }

// function splitSlotId(slotId: string): { date: string; time: string } | null {
//   if (!slotId) return null;
//   const [date, time] = slotId.split("T");
//   return date && time ? { date, time } : null;
// }

// export class WalkInRepository {
//   private collection: Collection<WalkInDocument>;

//   constructor(private db: Db) {
//     this.collection = db.collection<WalkInDocument>("walkins");
//   }

//   // --------------------------------------------------
//   // Helpers
//   // --------------------------------------------------

//   private rank(priority: WalkInPriority) {
//     return priority === "URGENT" ? 0 : 1;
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
//     return `WW-${String(n).padStart(3, "0")}`;
//   }

//   /**
//    * Pick the next available slot from clinic.metadata.availableTimeSlots.
//    * Used ONLY for appointment-backed entries.
//    */
//   private async pickNextAvailableSlot(
//     clinicId: string,
//   ): Promise<string | null> {
//     const clinicsColl = this.db.collection<ClinicDocWithSlots>("clinics");

//     const clinic = await clinicsColl.findOne({ _id: clinicId });
//     const slots = clinic?.metadata?.availableTimeSlots;
//     if (!Array.isArray(slots) || slots.length === 0) return null;

//     const next = slots.find((slot) => slot.isAvailable !== false);
//     if (!next) return null;

//     await clinicsColl.updateOne(
//       {
//         _id: clinicId,
//         "metadata.availableTimeSlots.date": next.date,
//         "metadata.availableTimeSlots.time": next.time,
//       },
//       {
//         $set: { "metadata.availableTimeSlots.$.isAvailable": false },
//       },
//     );

//     return `${next.date}T${next.time}`;
//   }

//   // --------------------------------------------------
//   // Queries
//   // --------------------------------------------------

//   /** Lookup for patient-facing tracking */
//   async findByPublicId(publicId: string) {
//     return this.collection.findOne({ publicTrackingId: publicId });
//   }

//   /** All active tickets for a clinic */
//   async findByClinic(clinicId: string): Promise<WalkInTicketDTO[]> {
//     const list = await this.collection
//       .find({ clinicId, isRemoved: { $ne: true } })
//       .sort({ priorityRank: 1, issuedAt: 1 })
//       .toArray();

//     return list.map(mapTicket);
//   }

//   /** Get a single ticket by ID (non-removed) */
//   async findById(id: string): Promise<WalkInTicketDTO | null> {
//     const _id = new ObjectId(id);
//     const doc = await this.collection.findOne({
//       _id,
//       isRemoved: { $ne: true },
//     });
//     return doc ? mapTicket(doc) : null;
//   }

//   // --------------------------------------------------
//   // Mutations
//   // --------------------------------------------------

//   /**
//    * Create a new walk-in (or appointment-backed) token.
//    *
//    * 🔹 Pure WALK_IN:
//    *      - NO schedule required
//    *      - slotId will be null
//    *
//    * 🔹 APPOINTMENT:
//    *      - requires an available slot (data.slotId or pickNextAvailableSlot)
//    */
//   async create(data: CreateQueueEntryDTO): Promise<WalkInTicketDTO> {
//     const now = new Date();
//     const priority: WalkInPriority = data.priority ?? "STANDARD";

//     const isAppointmentBacked = data.sourceType === "APPOINTMENT";

//     let slotId: string | null = (data as any).slotId ?? null;

//     if (isAppointmentBacked) {
//       // For appointment-backed entries we still enforce a slot.
//       if (!slotId) {
//         slotId = await this.pickNextAvailableSlot(data.clinicId);
//         if (!slotId) {
//           throw new Error("No available time slots for this clinic.");
//         }
//       }
//     } else {
//       // Pure walk-in: no schedule required; slot may remain null.
//       slotId = slotId ?? null;
//     }

//     const tokenNumber = await this.nextTokenNumber(data.clinicId);

//     const doc: WalkInDocument = {
//       clinicId: data.clinicId,
//       patientName: data.patientName,
//       reason: data.reason,
//       status: "WAITING",
//       priority,
//       tokenNumber,
//       token: this.formatToken(tokenNumber),
//       issuedAt: now,

//       // new patient-facing tracking id
//       publicTrackingId: new ObjectId().toHexString(),

//       sourceType: (data as any).sourceType ?? "WALK_IN",
//       appointmentId: (data as any).appointmentId,

//       contactInfo: (data as any).contactInfo,
//       notes: (data as any).notes,

//       slotId,

//       createdAt: now,
//       updatedAt: now,

//       isRemoved: false,
//       priorityRank: this.rank(priority),

//       notifiedNearFront: false,
//       notifiedCalled: false,

//       statusHistory: [
//         {
//           from: "WAITING",
//           to: "WAITING",
//           changedAt: now,
//         },
//       ],
//     };

//     const res = await this.collection.insertOne(doc);
//     const saved = await this.collection.findOne({ _id: res.insertedId });
//     const ticket = mapTicket(saved as WalkInDocument);

//     // Broadcast new token
//     try {
//       tokenFlowHub.broadcast({
//         type: "TOKEN_CREATED",
//         clinicId: ticket.clinicId,
//         payload: ticket,
//       });
//     } catch (err) {
//       // eslint-disable-next-line no-console
//       console.error("TOKEN_CREATED broadcast failed:", err);
//     }

//     return ticket;
//   }

//   /** Update status, manage slots, and send notifications */
//   async updateStatus(
//     id: string,
//     next: WalkInStatus,
//   ): Promise<WalkInTicketDTO | null> {
//     const _id = new ObjectId(id);
//     const current = await this.collection.findOne({ _id });
//     if (!current) return null;

//     // no-op
//     if (current.status === next) {
//       return mapTicket(current);
//     }

//     const allowed: Record<WalkInStatus, WalkInStatus[]> = {
//       WAITING: ["CALLED", "NO_SHOW", "CANCELLED"],
//       CALLED: ["IN_ROOM", "NO_SHOW", "CANCELLED", "COMPLETED"],
//       IN_ROOM: ["COMPLETED", "NO_SHOW", "CANCELLED"],
//       COMPLETED: [],
//       NO_SHOW: ["CALLED"],
//       CANCELLED: [],
//       REMOVED: [],
//     };

//     if (!allowed[current.status]?.includes(next)) {
//       throw new Error(`Invalid transition: ${current.status} → ${next}`);
//     }

//     const now = new Date();

//     const res = await this.collection.findOneAndUpdate(
//       { _id },
//       {
//         $set: {
//           status: next,
//           updatedAt: now,
//           ...(next === "CALLED" && { calledAt: now }),
//           ...(next === "IN_ROOM" && { inRoomAt: now }),
//           ...(next === "COMPLETED" ||
//           next === "NO_SHOW" ||
//           next === "CANCELLED"
//             ? { completedAt: now }
//             : {}),
//         },
//         $push: {
//           statusHistory: {
//             from: current.status,
//             to: next,
//             changedAt: now,
//           },
//         },
//       },
//       { returnDocument: "after" },
//     );

//     const updatedDoc = (res as any).value ?? null;
//     if (!updatedDoc) return null;

//     // Broadcast update
//     try {
//       tokenFlowHub.broadcast({
//         type: "TOKEN_UPDATED",
//         clinicId: updatedDoc.clinicId,
//         payload: mapTicket(updatedDoc),
//       });
//     } catch (err) {
//       // eslint-disable-next-line no-console
//       console.error("TOKEN_UPDATED broadcast failed:", err);
//     }

//     // Free the clinic slot on CANCELLED or NO_SHOW (appointment-backed only)
//     if ((next === "CANCELLED" || next === "NO_SHOW") && current.slotId) {
//       const pieces = splitSlotId(current.slotId);
//       if (pieces) {
//         const clinicsColl = this.db.collection<ClinicDocWithSlots>("clinics");
//         await clinicsColl.updateOne(
//           {
//             _id: current.clinicId,
//             "metadata.availableTimeSlots.date": pieces.date,
//             "metadata.availableTimeSlots.time": pieces.time,
//           },
//           {
//             $set: { "metadata.availableTimeSlots.$.isAvailable": true },
//           },
//         );
//       }
//     }

//     // Step 8 — send “You have been called return to clinic” once
//     if (next === "CALLED" && !current.notifiedCalled && current.contactInfo) {
//       try {
//         const msg = `You have been called. Please return to clinic ${current.clinicId} now.`;
//         await notifier.sendSMS(current.contactInfo, msg);
//         await this.collection.updateOne(
//           { _id },
//           { $set: { notifiedCalled: true } },
//         );
//       } catch (err) {
//         // eslint-disable-next-line no-console
//         console.error("Failed to send CALLED SMS:", err);
//       }
//     }

//     return mapTicket(updatedDoc);
//   }

//   /** Soft remove */
//   async softRemove(id: string): Promise<boolean> {
//     const res = await this.collection.findOneAndUpdate(
//       { _id: new ObjectId(id) },
//       { $set: { isRemoved: true, updatedAt: new Date() } },
//       { returnDocument: "after" },
//     );
//     const updatedDoc = (res as any).value ?? null;
//     return !!updatedDoc;
//   }

//   async updateFlags(
//     id: string,
//     flags: Partial<{
//       notifiedNearFront: boolean;
//       notifiedReady: boolean;
//     }>,
//   ) {
//     await this.collection.updateOne(
//       { _id: new ObjectId(id) },
//       { $set: flags },
//     );
//   }

//   /** Remove all walk-ins older than N hours */
//   async cleanupOldWalkIns(hours = 10): Promise<number> {
//     const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);

//     const oldTickets = await this.collection
//       .find({
//         issuedAt: { $lt: cutoff },
//         isRemoved: { $ne: true },
//       })
//       .toArray();

//     if (oldTickets.length === 0) return 0;

//     const clinicsColl = this.db.collection<ClinicDocWithSlots>("clinics");

//     for (const t of oldTickets) {
//       // 1. Soft remove
//       await this.collection.updateOne(
//         { _id: t._id },
//         {
//           $set: {
//             isRemoved: true,
//             updatedAt: new Date(),
//           },
//         },
//       );

//       // 2. Free slot (if this entry actually had one)
//       if (t.slotId) {
//         const parts = t.slotId.split("T");
//         if (parts.length === 2) {
//           await clinicsColl.updateOne(
//             {
//               _id: t.clinicId,
//               "metadata.availableTimeSlots.date": parts[0],
//               "metadata.availableTimeSlots.time": parts[1],
//             },
//             { $set: { "metadata.availableTimeSlots.$.isAvailable": true } },
//           );
//         }
//       }

//       // 3. Broadcast as TOKEN_DELETED (existing TokenFlowEventType)
//       try {
//         tokenFlowHub.broadcast({
//           type: "TOKEN_DELETED",
//           clinicId: t.clinicId,
//           payload: { id: t._id!.toHexString() },
//         });
//       } catch {
//         // swallow WS errors – cleanup must still succeed
//       }
//     }

//     return oldTickets.length;
//   }
// }



//Version #3:


import type {
  CreateWalkInDTO,
  WalkInPriority,
  WalkInStatus,
  WalkInTicketDTO,
} from "@walkinwatch/common/types";
import type { Collection, Db } from "mongodb";
import { ObjectId } from "mongodb";

import { tokenFlowHub } from "../realtime/tokenFlowHub";
import { NotificationService } from "../services/notificationService";

const notifier = new NotificationService();

/**
 * Mongo document for a walk-in / queue entry.
 * Mirrors WalkInTicketDTO plus some internal fields.
 */
interface WalkInDocument extends Omit<WalkInTicketDTO, "id"> {
  id?: string;
  _id?: ObjectId;

  // Public tracking for patient portal
  publicTrackingId?: string;

  // Source linkage
  sourceType: "WALK_IN" | "APPOINTMENT";
  appointmentId?: string;

  // Internal flags
  isRemoved?: boolean;
  inRoomAt?: Date | null;
  cancelledAt?: Date | null;
  priorityRank?: number;

  /**
   * Stored reference to the clinic time slot this walk-in occupies.
   * Mirrors WalkInTicketDTO.slotId.
   */
  slotId: string | null;

  notifiedNearFront?: boolean;
  notifiedCalled?: boolean;

  // Keeps a log of all status changes
  statusHistory?: {
    from: WalkInStatus;
    to: WalkInStatus;
    changedAt: Date;
  }[];
}

/**
 * Payload accepted by the repository:
 *  - plain walk-ins (CreateWalkInDTO + issuedBy)
 *  - appointment-backed queue entries (must include slotId)
 */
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

/**
 * Maps a Mongo document to the public DTO.
 */
const mapTicket = (doc: WalkInDocument): WalkInTicketDTO => ({
  id: doc._id?.toHexString() ?? doc.id ?? "",

  clinicId: doc.clinicId,
  patientName: doc.patientName,
  reason: doc.reason,
  status: doc.status,
  tokenNumber: doc.tokenNumber,
  token: doc.token,
  priority: doc.priority,
  issuedAt: doc.issuedAt,

  slotId: doc.slotId ?? null,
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

function splitSlotId(slotId: string): { date: string; time: string } | null {
  if (!slotId) return null;
  const [date, time] = slotId.split("T");
  return date && time ? { date, time } : null;
}

export class WalkInRepository {
  private collection: Collection<WalkInDocument>;

  constructor(private db: Db) {
    this.collection = db.collection<WalkInDocument>("walkins");
  }

  // --------------------------------------------------
  // Helpers
  // --------------------------------------------------

  private rank(priority: WalkInPriority) {
    return priority === "URGENT" ? 0 : 1;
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
    return `WW-${String(n).padStart(3, "0")}`;
  }

  /**
   * Pick the next available slot from clinic.metadata.availableTimeSlots.
   * Used ONLY for appointment-backed entries.
   */
  private async pickNextAvailableSlot(
    clinicId: string,
  ): Promise<string | null> {
    const clinicsColl = this.db.collection<ClinicDocWithSlots>("clinics");

    const clinic = await clinicsColl.findOne({ _id: clinicId });
    const slots = clinic?.metadata?.availableTimeSlots;
    if (!Array.isArray(slots) || slots.length === 0) return null;

    const next = slots.find((slot) => slot.isAvailable !== false);
    if (!next) return null;

    await clinicsColl.updateOne(
      {
        _id: clinicId,
        "metadata.availableTimeSlots.date": next.date,
        "metadata.availableTimeSlots.time": next.time,
      },
      {
        $set: { "metadata.availableTimeSlots.$.isAvailable": false },
      },
    );

    return `${next.date}T${next.time}`;
  }

  // --------------------------------------------------
  // Queries
  // --------------------------------------------------

  /** Lookup for patient-facing tracking */
  async findByPublicId(publicId: string) {
    return this.collection.findOne({ publicTrackingId: publicId });
  }

  /** All active tickets for a clinic */
  async findByClinic(clinicId: string): Promise<WalkInTicketDTO[]> {
    const list = await this.collection
      .find({ clinicId, isRemoved: { $ne: true } })
      .sort({ priorityRank: 1, issuedAt: 1 })
      .toArray();

    return list.map(mapTicket);
  }

  /** Get a single ticket by ID (non-removed) */
  async findById(id: string): Promise<WalkInTicketDTO | null> {
    const _id = new ObjectId(id);
    const doc = await this.collection.findOne({
      _id,
      isRemoved: { $ne: true },
    });
    return doc ? mapTicket(doc) : null;
  }

  // --------------------------------------------------
  // Mutations
  // --------------------------------------------------

  /**
   * Create a new walk-in (or appointment-backed) token.
   *
   * 🔹 Pure WALK_IN:
   *      - NO schedule required
   *      - slotId will be null
   *
   * 🔹 APPOINTMENT:
   *      - requires an available slot (data.slotId or pickNextAvailableSlot)
   */
  async create(data: CreateQueueEntryDTO): Promise<WalkInTicketDTO> {
    const now = new Date();
    const priority: WalkInPriority = data.priority ?? "STANDARD";

    const isAppointmentBacked = data.sourceType === "APPOINTMENT";

    let slotId: string | null = (data as any).slotId ?? null;

    if (isAppointmentBacked) {
      // For appointment-backed entries we still enforce a slot.
      if (!slotId) {
        slotId = await this.pickNextAvailableSlot(data.clinicId);
        if (!slotId) {
          throw new Error("No available time slots for this clinic.");
        }
      }
    } else {
      // Pure walk-in: we do NOT require schedule/slots.
      slotId = slotId ?? null;
    }

    const tokenNumber = await this.nextTokenNumber(data.clinicId);

    const doc: WalkInDocument = {
      clinicId: data.clinicId,
      patientName: data.patientName,
      reason: data.reason,
      status: "WAITING",
      priority,
      tokenNumber,
      token: this.formatToken(tokenNumber),
      issuedAt: now,

      publicTrackingId: new ObjectId().toHexString(),

      sourceType: (data as any).sourceType ?? "WALK_IN",
      appointmentId: (data as any).appointmentId,

      contactInfo: (data as any).contactInfo,
      notes: (data as any).notes,

      slotId,

      createdAt: now,
      updatedAt: now,

      isRemoved: false,
      priorityRank: this.rank(priority),

      notifiedNearFront: false,
      notifiedCalled: false,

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
    const ticket = mapTicket(saved as WalkInDocument);

    // Broadcast new token
    try {
      tokenFlowHub.broadcast({
        type: "TOKEN_CREATED",
        clinicId: ticket.clinicId,
        payload: ticket,
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("TOKEN_CREATED broadcast failed:", err);
    }

    // Optional: recompute wait-times if WaitTimeService was injected
    if ((this as any).waitTimeService) {
      try {
        await (this as any).waitTimeService.recomputeForClinic(ticket.clinicId);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("Wait-time recompute failed (create):", err);
      }
    }

    return ticket;
  }

  /** Update status, manage slots, and send notifications */
  async updateStatus(
    id: string,
    next: WalkInStatus,
  ): Promise<WalkInTicketDTO | null> {
    const _id = new ObjectId(id);
    const current = await this.collection.findOne({ _id });
    if (!current) return null;

    // no-op
    if (current.status === next) {
      return mapTicket(current);
    }

    const allowed: Record<WalkInStatus, WalkInStatus[]> = {
      WAITING: ["CALLED", "NO_SHOW", "CANCELLED"],
      CALLED: ["IN_ROOM", "NO_SHOW", "CANCELLED", "COMPLETED"],
      IN_ROOM: ["COMPLETED", "NO_SHOW", "CANCELLED"],
      COMPLETED: [],
      NO_SHOW: ["CALLED"],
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
          ...(next === "CALLED" && { calledAt: now }),
          ...(next === "IN_ROOM" && { inRoomAt: now }),
          ...(next === "COMPLETED" ||
          next === "NO_SHOW" ||
          next === "CANCELLED"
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
      { returnDocument: "after" },
    );

    const updatedDoc = (res as any).value ?? null;
    if (!updatedDoc) return null;

    // Broadcast update
    try {
      tokenFlowHub.broadcast({
        type: "TOKEN_UPDATED",
        clinicId: updatedDoc.clinicId,
        payload: mapTicket(updatedDoc),
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("TOKEN_UPDATED broadcast failed:", err);
    }

    // Free the clinic slot on CANCELLED or NO_SHOW (appointment-backed only)
    if ((next === "CANCELLED" || next === "NO_SHOW") && current.slotId) {
      const pieces = splitSlotId(current.slotId);
      if (pieces) {
        const clinicsColl = this.db.collection<ClinicDocWithSlots>("clinics");
        await clinicsColl.updateOne(
          {
            _id: current.clinicId,
            "metadata.availableTimeSlots.date": pieces.date,
            "metadata.availableTimeSlots.time": pieces.time,
          },
          {
            $set: { "metadata.availableTimeSlots.$.isAvailable": true },
          },
        );
      }
    }

    // Step 8 — send “You have been called return to clinic” once
    if (next === "CALLED" && !current.notifiedCalled && current.contactInfo) {
      try {
        const msg = `You have been called. Please return to clinic ${current.clinicId} now.`;
        await notifier.sendSMS(current.contactInfo, msg);
        await this.collection.updateOne(
          { _id },
          { $set: { notifiedCalled: true } },
        );
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("Failed to send CALLED SMS:", err);
      }
    }

    // Optional: recompute wait-times if WaitTimeService was injected
    if ((this as any).waitTimeService) {
      try {
        await (this as any).waitTimeService.recomputeForClinic(
          updatedDoc.clinicId,
        );
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error("Wait-time recompute failed (updateStatus):", err);
      }
    }

    return mapTicket(updatedDoc);
  }

  /** Soft remove */
  async softRemove(id: string): Promise<boolean> {
    const res = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { isRemoved: true, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
    const updatedDoc = (res as any).value ?? null;
    return !!updatedDoc;
  }

  async updateFlags(
    id: string,
    flags: Partial<{
      notifiedNearFront: boolean;
      notifiedReady: boolean;
    }>,
  ) {
    await this.collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: flags },
    );
  }

  /** Remove all walk-ins older than N hours */
  async cleanupOldWalkIns(hours = 10): Promise<number> {
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);

    const oldTickets = await this.collection
      .find({
        issuedAt: { $lt: cutoff },
        isRemoved: { $ne: true },
      })
      .toArray();

    if (oldTickets.length === 0) return 0;

    const clinicsColl = this.db.collection<ClinicDocWithSlots>("clinics");

    for (const t of oldTickets) {
      // 1. Soft remove
      await this.collection.updateOne(
        { _id: t._id },
        {
          $set: {
            isRemoved: true,
            updatedAt: new Date(),
          },
        },
      );

      // 2. Free slot (if this entry actually had one)
      if (t.slotId) {
        const parts = t.slotId.split("T");
        if (parts.length === 2) {
          await clinicsColl.updateOne(
            {
              _id: t.clinicId,
              "metadata.availableTimeSlots.date": parts[0],
              "metadata.availableTimeSlots.time": parts[1],
            },
            { $set: { "metadata.availableTimeSlots.$.isAvailable": true } },
          );
        }
      }

      // 3. Broadcast as TOKEN_DELETED (existing TokenFlowEventType)
      try {
        tokenFlowHub.broadcast({
          type: "TOKEN_DELETED",
          clinicId: t.clinicId,
          payload: { id: t._id!.toHexString() },
        });
      } catch {
        // swallow WS errors – cleanup must still succeed
      }
    }

    return oldTickets.length;
  }
}
