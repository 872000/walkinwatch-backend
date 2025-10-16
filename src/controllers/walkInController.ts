import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
import type {
  Request,
  Response,
} from 'express';


import type { WalkInService } from '../services/walkInService';

import { BaseController } from './baseController';

export class WalkInController extends BaseController {
  constructor(private walkInService: WalkInService) {
    super();
  }

  public async list(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }
      const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;
      const tickets = await this.walkInService.list(clinicId);
      return this.sendSuccess(res, tickets);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async create(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }
      const ticket = await this.walkInService.create(req.body, req.user);
      return this.sendSuccess(res, ticket, 201);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async update(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }
      const ticket = await this.walkInService.update(req.params.id, req.body, req.user);
      if (!ticket) {
        return this.sendNotFound(res, 'Walk-in ticket not found');
      }
      return this.sendSuccess(res, ticket);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async remove(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }
      const deleted = await this.walkInService.remove(req.params.id, req.user);
      if (!deleted) {
        return this.sendNotFound(res, 'Walk-in ticket not found');
      }
      return this.sendSuccess(res, { success: true });
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async callNext(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }
      const clinicId = (req.query.clinicId as string) ?? DEFAULT_CLINIC_ID;
      const ticket = await this.walkInService.callNext(clinicId, req.user);
      return this.sendSuccess(res, ticket);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }
}
