import type { Request, Response } from 'express';

import type { ClinicService } from '../services/clinicService';

import { BaseController } from './baseController';

export class ClinicController extends BaseController {
  constructor(private clinicService: ClinicService) {
    super();
  }

  public async listClinics(_req: Request, res: Response): Promise<Response> {
    try {
      const clinics = await this.clinicService.listActiveClinics();
      return this.sendSuccess(res, clinics);
    } catch (error) {
      return this.sendError(res, error as Error);
    }
  }
}
