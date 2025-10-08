import {
  CreateWalkInDTO,
  UpdateWalkInDTO,
  UserDTO,
  WalkInPriority,
  WalkInStatus,
  WalkInTicketDTO,
} from '@walkinwatch/common/types';

import { ForbiddenError } from '../errors/forbiddenError';
import { ValidationError } from '../errors/validationError';
import { WalkInRepository } from '../repositories/walkInRepository';

const MANAGE_ROLES = ['ADMIN', 'STAFF'];

export class WalkInService {
  constructor(private walkInRepository: WalkInRepository) {}

  private ensureCanManage(user: UserDTO, ticket: WalkInTicketDTO) {
    const hasRole = user.roles?.some((role) => MANAGE_ROLES.includes(role));
    if (!hasRole && ticket.issuedBy !== user.id) {
      throw new ForbiddenError('Insufficient permissions to manage this walk-in ticket');
    }
  }

  private normalizePriority(priority?: WalkInPriority): WalkInPriority {
    if (!priority) {
      return 'STANDARD';
    }

    if (!['STANDARD', 'URGENT'].includes(priority)) {
      throw new ValidationError('Priority must be STANDARD or URGENT');
    }

    return priority;
  }

  public async list(clinicId: string): Promise<WalkInTicketDTO[]> {
    return this.walkInRepository.findByClinicId(clinicId);
  }

  public async create(data: CreateWalkInDTO, user: UserDTO): Promise<WalkInTicketDTO> {
    if (!data.patientName?.trim()) {
      throw new ValidationError('Patient name is required');
    }
    if (!data.reason?.trim()) {
      throw new ValidationError('Reason is required');
    }

    return this.walkInRepository.create({
      ...data,
      priority: this.normalizePriority(data.priority),
      issuedBy: user.id,
    });
  }

  public async update(
    id: string,
    updates: UpdateWalkInDTO,
    user: UserDTO,
  ): Promise<WalkInTicketDTO | null> {
    const ticket = await this.walkInRepository.findById(id);
    if (!ticket) {
      return null;
    }

    this.ensureCanManage(user, ticket);

    if (updates.priority) {
      updates.priority = this.normalizePriority(updates.priority);
    }

    if (updates.status && !['WAITING', 'CALLED', 'COMPLETED', 'NO_SHOW'].includes(updates.status)) {
      throw new ValidationError('Unsupported status for walk-in ticket');
    }

    if (updates.status === 'CALLED' && !updates.calledAt) {
      updates.calledAt = new Date();
    }
    if (updates.status === 'COMPLETED' && !updates.completedAt) {
      updates.completedAt = new Date();
    }

    return this.walkInRepository.update(id, updates);
  }

  public async remove(id: string, user: UserDTO): Promise<boolean> {
    const ticket = await this.walkInRepository.findById(id);
    if (!ticket) {
      return false;
    }

    this.ensureCanManage(user, ticket);
    return this.walkInRepository.delete(id);
  }

  public async callNext(clinicId: string, user: UserDTO): Promise<WalkInTicketDTO | null> {
    const next = await this.walkInRepository.getNextWaiting(clinicId);
    if (!next) {
      return null;
    }

    this.ensureCanManage(user, next);

    return this.walkInRepository.update(next.id, {
      status: 'CALLED',
      calledAt: new Date(),
    });
  }
}
