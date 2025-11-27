// import type {
//   CreateWalkInDTO,
//   UpdateWalkInDTO,
//   UserDTO,
//   WalkInPriority,
//   WalkInTicketDTO } from '@walkinwatch/common/types';

// import { ForbiddenError } from '../errors/forbiddenError';
// import { ValidationError } from '../errors/validationError';
// import type { WalkInRepository } from '../repositories/walkInRepository';

// const MANAGE_ROLES = ['ADMIN', 'STAFF'];

// export class WalkInService {
//   constructor(private walkInRepository: WalkInRepository) {}

//   private ensureCanManage(user: UserDTO, ticket: WalkInTicketDTO) {
//     const hasRole = user.roles?.some((role) => MANAGE_ROLES.includes(role));
//     if (!hasRole && ticket.issuedBy !== user.id) {
//       throw new ForbiddenError('Insufficient permissions to manage this walk-in ticket');
//     }
//   }

//   private normalizePriority(priority?: WalkInPriority): WalkInPriority {
//     if (!priority) {
//       return 'STANDARD';
//     }

//     if (!['STANDARD', 'URGENT'].includes(priority)) {
//       throw new ValidationError('Priority must be STANDARD or URGENT');
//     }

//     return priority;
//   }

//   public async list(clinicId: string): Promise<WalkInTicketDTO[]> {
//     return this.walkInRepository.findByClinicId(clinicId);
//   }

//   public async create(data: CreateWalkInDTO, user: UserDTO): Promise<WalkInTicketDTO> {
//     if (!data.patientName?.trim()) {
//       throw new ValidationError('Patient name is required');
//     }
//     if (!data.reason?.trim()) {
//       throw new ValidationError('Reason is required');
//     }

//     return this.walkInRepository.create({
//       ...data,
//       priority: this.normalizePriority(data.priority),
//       issuedBy: user.id,
//     });
//   }

//   public async update(
//     id: string,
//     updates: UpdateWalkInDTO,
//     user: UserDTO,
//   ): Promise<WalkInTicketDTO | null> {
//     const ticket = await this.walkInRepository.findById(id);
//     if (!ticket) {
//       return null;
//     }

//     this.ensureCanManage(user, ticket);

//     if (updates.priority) {
//       updates.priority = this.normalizePriority(updates.priority);
//     }

//     if (updates.status && !['WAITING', 'CALLED', 'COMPLETED', 'NO_SHOW'].includes(updates.status)) {
//       throw new ValidationError('Unsupported status for walk-in ticket');
//     }

//     if (updates.status === 'CALLED' && !updates.calledAt) {
//       updates.calledAt = new Date();
//     }
//     if (updates.status === 'COMPLETED' && !updates.completedAt) {
//       updates.completedAt = new Date();
//     }

//     return this.walkInRepository.update(id, updates);
//   }

//   public async remove(id: string, user: UserDTO): Promise<boolean> {
//     const ticket = await this.walkInRepository.findById(id);
//     if (!ticket) {
//       return false;
//     }

//     this.ensureCanManage(user, ticket);
//     return this.walkInRepository.delete(id);
//   }

//   public async callNext(clinicId: string, user: UserDTO): Promise<WalkInTicketDTO | null> {
//     const next = await this.walkInRepository.getNextWaiting(clinicId);
//     if (!next) {
//       return null;
//     }

//     this.ensureCanManage(user, next);

//     return this.walkInRepository.update(next.id, {
//       status: 'CALLED',
//       calledAt: new Date(),
//     });
//   }
// }

//Version #2:



// import type {
//   CreateWalkInDTO,
//   UpdateWalkInDTO,
//   UserDTO,
//   WalkInPriority,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';
// import { ForbiddenError } from '../errors/forbiddenError';
// import { ValidationError } from '../errors/validationError';
// import type { WalkInRepository } from '../repositories/walkInRepository';

// const MANAGE_ROLES = ['ADMIN', 'STAFF'];

// export class WalkInService {
//   constructor(private walkInRepository: WalkInRepository) {}

//   private ensureCanManage(user: UserDTO, ticket: WalkInTicketDTO) {
//     const hasRole = user.roles?.some((role) => MANAGE_ROLES.includes(role));
//     if (!hasRole && ticket.issuedBy !== user.id) {
//       throw new ForbiddenError('Insufficient permissions to manage this walk-in ticket');
//     }
//   }

//   private normalizePriority(priority?: WalkInPriority): WalkInPriority {
//     if (!priority) return 'STANDARD';
//     if (!['STANDARD', 'URGENT'].includes(priority)) {
//       throw new ValidationError('Priority must be STANDARD or URGENT');
//     }
//     return priority;
//   }

  

// /** ✅ List all walk-ins for a clinic with full mapping */
// public async list(clinicId: string): Promise<WalkInTicketDTO[]> {
//   const tickets = await this.walkInRepository.findByClinicId(clinicId);

//   return tickets.map((t: any) => ({
//     id: String(t.id ?? (t as any)?._id ?? ''),
//     clinicId: String(t.clinicId ?? ''),
//     patientName: String(t.patientName ?? ''),
//     reason: String(t.reason ?? ''),
//     priority: this.normalizePriority(t.priority),
//     status: (t.status as any) ?? 'WAITING',
//     tokenNumber: Number(t.tokenNumber ?? 0),
//     contactInfo: String(t.contactInfo ?? ''),
//     notes: String(t.notes ?? ''),
//     createdAt: t.createdAt ?? new Date(),
//     updatedAt: t.updatedAt ?? new Date(),
//     issuedBy: String(t.issuedBy ?? ''),
//     calledAt: t.calledAt ?? undefined,
//     completedAt: t.completedAt ?? undefined,
//   })) as WalkInTicketDTO[];
// }


// /** ✅ Create a ticket safely (type-cast payload for Mongo) */
// public async create(data: CreateWalkInDTO, user: UserDTO): Promise<WalkInTicketDTO> {
//   if (!data.patientName?.trim()) throw new ValidationError('Patient name is required');
//   if (!data.reason?.trim()) throw new ValidationError('Reason is required');

//   const newTicket = await this.walkInRepository.create({
//     ...(data as any),
//     priority: this.normalizePriority(data.priority),
//     issuedBy: user.id,
//     status: 'WAITING',
//   });

//   return {
//     id: newTicket.id ?? (newTicket as any)?._id?.toString(),
//     clinicId: String(newTicket.clinicId ?? ''),
//     patientName: String(newTicket.patientName ?? ''),
//     reason: String(newTicket.reason ?? ''),
//     priority: newTicket.priority,
//     status: newTicket.status,
//     tokenNumber: Number(newTicket.tokenNumber ?? 0),
//     contactInfo: String(newTicket.contactInfo ?? ''),
//     notes: String(newTicket.notes ?? ''),
//     createdAt: newTicket.createdAt ?? new Date(),
//     updatedAt: newTicket.updatedAt ?? new Date(),
//     issuedBy: String(newTicket.issuedBy ?? user.id),
//     calledAt: newTicket.calledAt ?? undefined,
//     completedAt: newTicket.completedAt ?? undefined,

//     // ✅ Add these two missing properties for full WalkInTicketDTO compliance
//     token: String((newTicket as any)?.token ?? ''),
//     issuedAt: newTicket.issuedAt ?? new Date(),
//   };
// }


//   /** ✅ Update ticket cleanly */
//   public async update(
//     id: string,
//     updates: UpdateWalkInDTO,
//     user: UserDTO,
//   ): Promise<WalkInTicketDTO | null> {
//     const ticket = await this.walkInRepository.findById(id);
//     if (!ticket) return null;

//     this.ensureCanManage(user, ticket);

//     if (updates.priority) updates.priority = this.normalizePriority(updates.priority);
//     if (updates.status && !['WAITING', 'CALLED', 'COMPLETED', 'NO_SHOW'].includes(updates.status)) {
//       throw new ValidationError('Unsupported status for walk-in ticket');
//     }

//     if (updates.status === 'CALLED' && !updates.calledAt) updates.calledAt = new Date();
//     if (updates.status === 'COMPLETED' && !updates.completedAt) updates.completedAt = new Date();

//     const updated = await this.walkInRepository.update(id, updates);
//     if (!updated) return null;

//     return {
//       id: updated.id ?? (updated as any)?._id?.toString(),
//       clinicId: String(updated.clinicId ?? ''),
//       patientName: String(updated.patientName ?? ''),
//       reason: String(updated.reason ?? ''),
//       priority: updated.priority,
//       status: updated.status,
//       tokenNumber: updated.tokenNumber ?? 0,
//       contactInfo: updated.contactInfo ?? '',
//       notes: updated.notes ?? '',
//       createdAt: updated.createdAt ?? new Date(),
//       updatedAt: updated.updatedAt ?? new Date(),
//       issuedBy: String(updated.issuedBy ?? ''),
//       calledAt: updated.calledAt ?? undefined,
//       completedAt: updated.completedAt ?? undefined,

//       // ✅ Added missing fields for WalkInTicketDTO compliance
//       token: String((updated as any)?.token ?? ''),
//       issuedAt: updated.issuedAt ?? new Date(),
//       };

//   }

//   /** ✅ Remove ticket safely */
//   public async remove(id: string, user: UserDTO): Promise<boolean> {
//     const ticket = await this.walkInRepository.findById(id);
//     if (!ticket) return false;
//     this.ensureCanManage(user, ticket);
//     return this.walkInRepository.delete(id);
//   }

//   /** ✅ Call next ticket safely */
//   public async callNext(clinicId: string, user: UserDTO): Promise<WalkInTicketDTO | null> {
//     const next = await this.walkInRepository.getNextWaiting(clinicId);
//     if (!next) return null;
//     this.ensureCanManage(user, next);

//     const updated = await this.walkInRepository.update(next.id, {
//       status: 'CALLED',
//       calledAt: new Date(),
//     });
//     if (!updated) return null;

//     return {
//         id: updated.id ?? (updated as any)?._id?.toString(),
//         clinicId: String(updated.clinicId ?? ''),
//         patientName: String(updated.patientName ?? ''),
//         reason: String(updated.reason ?? ''),
//         priority: updated.priority,
//         status: updated.status,
//         tokenNumber: updated.tokenNumber ?? 0,
//         contactInfo: updated.contactInfo ?? '',
//         notes: updated.notes ?? '',
//         createdAt: updated.createdAt ?? new Date(),
//         updatedAt: updated.updatedAt ?? new Date(),
//         issuedBy: String(updated.issuedBy ?? ''),
//         calledAt: updated.calledAt ?? undefined,
//         completedAt: updated.completedAt ?? undefined,

//         // ✅ Add required WalkInTicketDTO fields
//         token: String((updated as any)?.token ?? ''),
//         issuedAt: updated.issuedAt ?? new Date(),
// };

//   }
// }



//Version #3:


// src/services/walkInService.ts

// import type {
//   CreateWalkInDTO,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';
// import { WalkInRepository } from '@/repositories/walkInRepository';

// import type WebSocketManager from '@/websockets/websocketManager';


// export class WalkInService {
//   constructor(private repo: WalkInRepository) {}
//   _wsManager?: WebSocketManager
//   /** List all active (non-removed) tickets */
//   list(clinicId: string): Promise<WalkInTicketDTO[]> {
//     return this.repo.findByClinic(clinicId);
//   }

//   /** Create new ticket */
//   create(data: CreateWalkInDTO, user: { email?: string } | null) {
//     return this.repo.create({
//       ...data,
//       issuedBy: user?.email ?? 'system',
//     });
//   }

//   /** Update ticket status */
//   update(id: string, body: { status: WalkInStatus }, _user: unknown) {
//     return this.repo.updateStatus(id, body.status);
//   }

//   /** Remove (soft delete) */
//   remove(id: string, _user: unknown) {
//     return this.repo.softRemove(id);
//   }

//   /** Call next (fetch next WAITING and mark CALLED) */
//   async callNext(
//     clinicId: string,
//     _user: unknown,
//   ): Promise<WalkInTicketDTO | null> {
//     const tickets = await this.repo.findByClinic(clinicId);

//     const next = tickets.find(
//       (t: WalkInTicketDTO) => t.status === 'WAITING',
//     );
//     if (!next) return null;

//     return this.repo.updateStatus(next.id, 'CALLED');
//   }
// }


//Version #4:


// src/services/walkInService.ts

// import type {
//   CreateWalkInDTO,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';
// import { WalkInRepository } from '@/repositories/walkInRepository';
// import type WebSocketManager from '@/websockets/websocketManager';

// import { tokenFlowHub } from '../realtime/tokenFlowHub';


// export class WalkInService {
//   constructor(
//     private repo: WalkInRepository,
//     private _wsManager?: WebSocketManager,   // <-- THIS FIXES THE ERROR
//   ) {}

//   /** List all active (non-removed) tickets */
//   list(clinicId: string): Promise<WalkInTicketDTO[]> {
//     return this.repo.findByClinic(clinicId);
//   }

//   /** Create new ticket */
//   create(data: CreateWalkInDTO, user: { email?: string } | null) {
//     return this.repo.create({
//       ...data,
//       issuedBy: user?.email ?? 'system',
//     });
//   }

//   /** Update ticket status */
//   update(id: string, body: { status: WalkInStatus }, _user: unknown) {
//     return this.repo.updateStatus(id, body.status);
//   }

//   /** Remove (soft delete) */
//   remove(id: string, _user: unknown) {
//     return this.repo.softRemove(id);
//   }

//   /** Call next (fetch next WAITING and mark CALLED) */
//   async callNext(
//     clinicId: string,
//     _user: unknown,
//   ): Promise<WalkInTicketDTO | null> {
//     const tickets = await this.repo.findByClinic(clinicId);

//     const next = tickets.find(
//       (t: WalkInTicketDTO) => t.status === 'WAITING',
//     );

//     if (!next) return null;

//     return this.repo.updateStatus(next.id, 'CALLED');
//   }
// }


//Version #5:

// // src/services/walkInService.ts

// import type {
//   CreateWalkInDTO,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';

// import { WalkInRepository } from '@/repositories/walkInRepository';
// import type WebSocketManager from '@/websockets/websocketManager';

// import { tokenFlowHub } from '../realtime/tokenFlowHub';


// export class WalkInService {
//   constructor(
//     private repo: WalkInRepository,
//     private wsManager?: WebSocketManager,   // optional but available
//   ) {}

//   /** ------------------------------------------------------------------
//    * LIST all active (non-removed) walk-in tickets for a clinic
//    * ------------------------------------------------------------------ */
//   list(clinicId: string): Promise<WalkInTicketDTO[]> {
//     return this.repo.findByClinic(clinicId);
//   }

//   /** ------------------------------------------------------------------
//    * CREATE a new walk-in ticket
//    * ------------------------------------------------------------------ */
//   async create(data: CreateWalkInDTO, user: { email?: string } | null) {
//     const created = await this.repo.create({
//       ...data,
//       issuedBy: user?.email ?? 'system',
//     });

//     // 🔥 Real-time event
//     tokenFlowHub.broadcast({
//       type: 'TOKEN_CREATED',
//       clinicId: created.clinicId,
//       payload: created,
//     });

//     return created;
//   }

//   /** ------------------------------------------------------------------
//    * UPDATE a walk-in ticket’s status
//    * ------------------------------------------------------------------ */
//   async update(id: string, body: { status: WalkInStatus }) {
//     const updated = await this.repo.updateStatus(id, body.status);

//     if (updated) {
//       tokenFlowHub.broadcast({
//         type: 'TOKEN_UPDATED',
//         clinicId: updated.clinicId,
//         payload: updated,
//       });
//     }

//     return updated;
//   }

//   /** ------------------------------------------------------------------
//    * SOFT DELETE a walk-in ticket
//    * ------------------------------------------------------------------ */
//   async remove(id: string) {
//     const existing = await this.repo.findById(id);
//     if (!existing) return false;

//     const ok = await this.repo.softRemove(id);
//     if (!ok) return false;

//     // 🔥 Real-time delete event
//     tokenFlowHub.broadcast({
//       type: 'TOKEN_DELETED',
//       clinicId: existing.clinicId,
//       payload: { id },
//     });

//     return true;
//   }

//   /** ------------------------------------------------------------------
//    * CALL NEXT — fetch next WAITING, mark CALLED, broadcast
//    * ------------------------------------------------------------------ */
//   async callNext(clinicId: string): Promise<WalkInTicketDTO | null> {
//     // 1. Get queue list
//     const tickets = await this.repo.findByClinic(clinicId);

//     // 2. Find next waiting token
//     const next = tickets.find(t => t.status === 'WAITING');
//     if (!next) return null;

//     // 3. Update status → CALLED
//     const called = await this.repo.updateStatus(next.id, 'CALLED');
//     if (!called) return null;

//     // 4. Broadcast real-time "CALL NEXT"
//     tokenFlowHub.broadcast({
//       type: 'CALL_NEXT',
//       clinicId,
//       payload: called,
//     });

//     return called;
//   }
//   private broadcastQueueEvent(clinicId: string, event: any) {
//   this._wsManager?.broadcastToClinic(clinicId, event);
// }

// this.broadcastQueueEvent(inserted.clinicId, {
//   type: "TOKEN_CREATED",
//   payload: inserted
// });

// this.broadcastQueueEvent(updated.clinicId, {
//   type: "TOKEN_UPDATED",
//   payload: updated
// });
// this.broadcastQueueEvent(existing.clinicId, {
//   type: "TOKEN_DELETED",
//   payload: { id }
// });

// this.broadcastQueueEvent(clinicId, {
//   type: "CALL_NEXT",
//   payload: next
// });

  
// }


//Version #6:

// src/services/walkInService.ts

// import type {
//   CreateWalkInDTO,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';

// import { WalkInRepository } from '@/repositories/walkInRepository';
// import type WebSocketManager from '@/websockets/websocketManager';

// import { tokenFlowHub } from '../realtime/tokenFlowHub';

// export class WalkInService {
//   constructor(
//     private repo: WalkInRepository,
//     private wsManager?: WebSocketManager, // optional
//   ) {}

//   // -------------------------------------------
//   // Shared helper — WS manager broadcast
//   // -------------------------------------------
//   private broadcastQueueEvent(clinicId: string, event: any) {
//     try {
//       this.wsManager?.broadcastToClinic(clinicId, event);
//     } catch (err) {
//       console.error('WS Manager broadcast failed:', err);
//     }
//   }

//   // ------------------------------------------------------------------
//   // LIST
//   // ------------------------------------------------------------------
//   list(clinicId: string): Promise<WalkInTicketDTO[]> {
//     return this.repo.findByClinic(clinicId);
//   }

//   // ------------------------------------------------------------------
//   // CREATE
//   // ------------------------------------------------------------------
//   async create(data: CreateWalkInDTO, user: { email?: string } | null) {
//     const created = await this.repo.create({
//       ...data,
//       issuedBy: user?.email ?? 'system',
//     });

//     // 1) tokenFlowHub broadcast
//     tokenFlowHub.broadcast({
//       type: 'TOKEN_CREATED',
//       clinicId: created.clinicId,
//       payload: created,
//     });

//     // 2) WS Manager broadcast
//     this.broadcastQueueEvent(created.clinicId, {
//       type: 'TOKEN_CREATED',
//       payload: created,
//     });

//     return created;
//   }

//   // ------------------------------------------------------------------
//   // UPDATE
//   // ------------------------------------------------------------------
//   async update(id: string, body: { status: WalkInStatus }) {
//     const updated = await this.repo.updateStatus(id, body.status);
//     if (!updated) return null;

//     tokenFlowHub.broadcast({
//       type: 'TOKEN_UPDATED',
//       clinicId: updated.clinicId,
//       payload: updated,
//     });

//     this.broadcastQueueEvent(updated.clinicId, {
//       type: 'TOKEN_UPDATED',
//       payload: updated,
//     });

//     return updated;
//   }

//   // ------------------------------------------------------------------
//   // DELETE
//   // ------------------------------------------------------------------
//   async remove(id: string) {
//     const existing = await this.repo.findById(id);
//     if (!existing) return false;

//     const ok = await this.repo.softRemove(id);
//     if (!ok) return false;

//     tokenFlowHub.broadcast({
//       type: 'TOKEN_DELETED',
//       clinicId: existing.clinicId,
//       payload: { id },
//     });

//     this.broadcastQueueEvent(existing.clinicId, {
//       type: 'TOKEN_DELETED',
//       payload: { id },
//     });

//     return true;
//   }

//   // ------------------------------------------------------------------
//   // CALL NEXT
//   // ------------------------------------------------------------------
//   async callNext(clinicId: string): Promise<WalkInTicketDTO | null> {
//     const tickets = await this.repo.findByClinic(clinicId);

//     const next = tickets.find(t => t.status === 'WAITING');
//     if (!next) return null;

//     const called = await this.repo.updateStatus(next.id, 'CALLED');
//     if (!called) return null;

//     tokenFlowHub.broadcast({
//       type: 'CALL_NEXT',
//       clinicId,
//       payload: called,
//     });

//     this.broadcastQueueEvent(clinicId, {
//       type: 'CALL_NEXT',
//       payload: called,
//     });

//     return called;
//   }
// }


//Version #7:

// import type {
//   CreateWalkInDTO,
//   WalkInStatus,
//   WalkInTicketDTO,
// } from '@walkinwatch/common/types';

// import { WalkInRepository } from '@/repositories/walkInRepository';
// import type WebSocketManager from '@/websockets/websocketManager';


// export class WalkInService {
//   constructor(
//     private repo: WalkInRepository,
//     private _wsManager?: WebSocketManager
//   ) {}

//   /** Short helper for WS events */
//   private broadcast(clinicId: string, event: any) {
//     try {
//       this._wsManager?.broadcastToClinic(clinicId, event);
//     } catch (err) {
//       console.error('WS broadcast failed:', err);
//     }
//   }

//   /** Always push updated snapshot */
//   private async broadcastSnapshot(clinicId: string) {
//     const snapshot = await this.repo.findByClinic(clinicId);
//     this.broadcast(clinicId, {
//       type: 'QUEUE_SNAPSHOT',
//       payload: snapshot,
//     });
//   }

//   /** List all active tickets */
//   list(clinicId: string): Promise<WalkInTicketDTO[]> {
//     return this.repo.findByClinic(clinicId);
//   }

//       // ------------------------------------------
//     // Create new walk-in ticket
//     // ------------------------------------------
//     async create(
//       data: CreateWalkInDTO,
//       user: { email?: string } | null
//     ): Promise<WalkInTicketDTO> {
//       const created = await this.repo.create({
//         ...data,
//         issuedBy: user?.email ?? "system",
//       });

//       // 🔥 Real-time event expected by frontend
//       this.broadcast(created.clinicId, {
//         type: "WALKIN_CREATED",
//         data: created,
//       });

//       await this.broadcastSnapshot(created.clinicId);
//       return created;
//     }
//     // ------------------------------------------
//     // Update walk-in status
//     // ------------------------------------------
//     async update(
//       id: string,
//       body: { status: WalkInStatus },
//       _user: unknown
//     ): Promise<WalkInTicketDTO | null> {
//       const updated = await this.repo.updateStatus(id, body.status);
//       if (!updated) return null;

//       this.broadcast(updated.clinicId, {
//         type: "WALKIN_UPDATED",
//         data: updated,
//       });

//       await this.broadcastSnapshot(updated.clinicId);
//       return updated;
//     }

//         // ------------------------------------------
//       // Soft delete walk-in
//       // ------------------------------------------
//       async remove(id: string, _user: unknown): Promise<boolean> {
//         const existing = await this.repo.findById(id);
//         if (!existing) return false;

//         const removed = await this.repo.softRemove(id);

//         if (removed) {
//           this.broadcast(existing.clinicId, {
//             type: "WALKIN_DELETED",
//             data: { id },
//           });

//           await this.broadcastSnapshot(existing.clinicId);
//         }

//         return removed;
//       }

//         // ------------------------------------------
//       // Call Next
//       // ------------------------------------------
//       async callNext(
//         clinicId: string,
//         _user: unknown
//       ): Promise<WalkInTicketDTO | null> {
//         const tickets = await this.repo.findByClinic(clinicId);
//         const next = tickets.find((t) => t.status === "WAITING");

//         if (!next) return null;

//         const updated = await this.repo.updateStatus(next.id, "CALLED");

//         if (updated) {
//           this.broadcast(clinicId, {
//             type: "CALL_NEXT",
//             data: updated,
//           });

//           await this.broadcastSnapshot(clinicId);
//         }

//         return updated;
//       }
// }


//Version #8:

import type {
  CreateWalkInDTO,
  WalkInStatus,
  WalkInTicketDTO,
} from '@walkinwatch/common/types';

import { WalkInRepository } from '@/repositories/walkInRepository';
import type WebSocketManager from '@/websockets/websocketManager';

export class WalkInService {
  constructor(
    private repo: WalkInRepository,
    private _wsManager?: WebSocketManager
  ) {}

  /** WS shortcut */
  private broadcast(clinicId: string, event: any) {
    try {
      this._wsManager?.broadcastToClinic(clinicId, event);
    } catch (err) {
      console.error('WS broadcast failed:', err);
    }
  }
  private async broadcastSnapshot(clinicId: string) {
  const snapshot = await this.repo.findByClinic(clinicId);

  // Notify patients when queue changes
  const queue = await this.repo.findByClinic(clinicId);

      const progressList = this.evaluateProgress(queue);
      await this.evaluateProgressNotifications(progressList, clinicId);


  this.broadcast(clinicId, {
    type: "QUEUE_SNAPSHOT",
    payload: snapshot,
  });
}


/**
 * STEP 1 — evaluates current patient positions in the queue
 */
private evaluateProgress(unifiedQueue: any[]) {
  return unifiedQueue.map((item, index) => ({
    id: item.id,
    position: index,
    priority: item.priority,
    ticket: item,
  }));
}

  // --------------------------------------------------
// STEP — Patient Notification Engine (PMP-95)
// --------------------------------------------------
/**
 * STEP 15 — Broadcast near-front + ready events
 */
private async evaluateProgressNotifications(list: any[], clinicId: string) {
  for (const p of list) {
    // When patient moves to 2nd in queue (index 1)
    if (p.position === 1) {
      this.broadcast(clinicId, {
        type: "PATIENT_NEAR_FRONT",
        data: {
          ticketId: p.id,
          position: p.position,
        },
      });
    }

    // When patient becomes first (index 0)
    if (p.position === 0) {
      this.broadcast(clinicId, {
        type: "PATIENT_READY",
        data: {
          ticketId: p.id,
          position: p.position,
        },
      });
    }
  }
}

  /** GET list of walk-ins */
  list(clinicId: string): Promise<WalkInTicketDTO[]> {
    return this.repo.findByClinic(clinicId);
  }

  // --------------------------------------------------
  // CREATE
  // --------------------------------------------------
  async create(
    data: CreateWalkInDTO,
    user: { email?: string } | null
  ): Promise<WalkInTicketDTO> {
    const created = await this.repo.create({
      ...data,
      issuedBy: user?.email ?? "system",
    });

    this.broadcast(created.clinicId, {
      type: "WALKIN_CREATED",
      data: created,
    });

    await this.broadcastSnapshot(created.clinicId);
    return created;
  }

  // --------------------------------------------------
  // UPDATE
  // New signature: update(id body)
  // --------------------------------------------------
  async update(
    id: string,
    body: { status: WalkInStatus }
  ): Promise<WalkInTicketDTO | null> {
    const updated = await this.repo.updateStatus(id, body.status);
    if (!updated) return null;

    this.broadcast(updated.clinicId, {
      type: "WALKIN_UPDATED",
      data: updated,
    });

    await this.broadcastSnapshot(updated.clinicId);
    return updated;
  }

  // --------------------------------------------------
  // REMOVE
  // New signature: remove(id)
  // --------------------------------------------------
  async remove(id: string): Promise<boolean> {
    const existing = await this.repo.findById(id);
    if (!existing) return false;

    const removed = await this.repo.softRemove(id);

    if (removed) {
      this.broadcast(existing.clinicId, {
        type: "WALKIN_DELETED",
        data: { id },
      });

      await this.broadcastSnapshot(existing.clinicId);
    }

    return removed;
  }

  // --------------------------------------------------
  // CALL NEXT
  // New signature: callNext(clinicId)
  // --------------------------------------------------
  // async callNext(clinicId: string): Promise<WalkInTicketDTO | null> {
  //   const tickets = await this.repo.findByClinic(clinicId);
  //   const next = tickets.find((t) => t.status === "WAITING");

  //   if (!next) return null;

  //   const updated = await this.repo.updateStatus(next.id, "CALLED");

  //   if (updated) {
  //     this.broadcast(clinicId, {
  //       type: "CALL_NEXT",
  //       data: updated,
  //     });

  //     await this.broadcastSnapshot(clinicId);
  //   }

  //   return updated;
  // }

  async callNext(clinicId: string): Promise<WalkInTicketDTO | null> {
  // 1. Load queue
  const tickets = await this.repo.findByClinic(clinicId);

  // 2. Pick first waiting
  const next = tickets.find((t) => t.status === "WAITING");
  if (!next) return null;

  // 3. Update DB
  const updated = await this.repo.updateStatus(next.id, "CALLED");
  if (!updated) return null;

  // 4. Broadcast CALL_NEXT event
  this.broadcast(clinicId, {
    type: "CALL_NEXT",
    data: updated,
  });

  // 5. Refresh queue snapshot + trigger PMP-95 notifications
  await this.broadcastSnapshot(clinicId);

  return updated;
}

}
