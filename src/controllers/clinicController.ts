// import type { Request, Response } from 'express';

// import type { ClinicService } from '../services/clinicService';

// import { BaseController } from './baseController';

// export class ClinicController extends BaseController {
//   constructor(private clinicService: ClinicService) {
//     super();
//   }

//   public async listClinics(_req: Request, res: Response): Promise<Response> {
//     try {
//       const clinics = await this.clinicService.listActiveClinics();
//       return this.sendSuccess(res, clinics);
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }
// }


import type { Request, Response } from 'express';
import type { ClinicService } from '../services/clinicService';
import { BaseController } from './baseController';

export class ClinicController extends BaseController {
  constructor(private clinicService: ClinicService) {
    super();
  }

  /**
   * GET /api/clinics
   * Fetch all active clinics
   */
  public async listClinics(_req: Request, res: Response): Promise<Response> {
    try {
      const clinics = await this.clinicService.listActiveClinics();

      // ✅ Ensure frontend gets { data: clinics }
      return res.status(200).json({ data: clinics });
    } catch (error) {
      console.error('Error fetching clinics:', error);
      return res.status(500).json({ message: 'Failed to load clinics.' });
    }
  }
}
