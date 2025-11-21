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

import type {
  CreateWalkInDTO,
  WalkInStatus,
  WalkInTicketDTO,
} from '@walkinwatch/common/types';
import { WalkInRepository } from '@/repositories/walkInRepository';

export class WalkInService {
  constructor(private repo: WalkInRepository) {}

  /** List all active (non-removed) tickets */
  list(clinicId: string): Promise<WalkInTicketDTO[]> {
    return this.repo.findByClinic(clinicId);
  }

  /** Create new ticket */
  create(data: CreateWalkInDTO, user: { email?: string } | null) {
    return this.repo.create({
      ...data,
      issuedBy: user?.email ?? 'system',
    });
  }

  /** Update ticket status */
  update(id: string, body: { status: WalkInStatus }, _user: unknown) {
    return this.repo.updateStatus(id, body.status);
  }

  /** Remove (soft delete) */
  remove(id: string, _user: unknown) {
    return this.repo.softRemove(id);
  }

  /** Call next (fetch next WAITING and mark CALLED) */
  async callNext(
    clinicId: string,
    _user: unknown,
  ): Promise<WalkInTicketDTO | null> {
    const tickets = await this.repo.findByClinic(clinicId);

    const next = tickets.find(
      (t: WalkInTicketDTO) => t.status === 'WAITING',
    );
    if (!next) return null;

    return this.repo.updateStatus(next.id, 'CALLED');
  }
}
