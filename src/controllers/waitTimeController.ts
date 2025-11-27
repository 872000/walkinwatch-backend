import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
import type {
  Request,
  Response,
} from 'express';


import type { WaitTimeService } from '../services/waitTimeService';

import { BaseController } from './baseController';

export class WaitTimeController extends BaseController {
  constructor(private waitTimeService: WaitTimeService) {
    super();
  }

  

  public async getSnapshot(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const clinicId = (req.params.clinicId) ?? DEFAULT_CLINIC_ID;
      const snapshot = await this.waitTimeService.getSnapshot(clinicId);
      return this.sendSuccess(res, snapshot ?? { clinicId, averageMinutes: 0 });
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }

  public async updateSnapshot(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) {
        return this.sendUnauthorized(res);
      }

      const clinicId = req.params.clinicId;
      const snapshot = await this.waitTimeService.update(
        clinicId,
        Number(req.body.averageMinutes ?? 0),
        req.user,
      );
      return this.sendSuccess(res, snapshot);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }
}
