// import { DEFAULT_CLINIC_ID } from '@walkinwatch/common/constants';
// import type {
//   Request,
//   Response,
// } from 'express';


// import type { WaitTimeService } from '../services/waitTimeService';

// import { BaseController } from './baseController';

// export class WaitTimeController extends BaseController {
//   constructor(private waitTimeService: WaitTimeService) {
//     super();
//   }

  

//   public async getSnapshot(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) {
//         return this.sendUnauthorized(res);
//       }

//       const clinicId = (req.params.clinicId) ?? DEFAULT_CLINIC_ID;
//       const snapshot = await this.waitTimeService.getSnapshot(clinicId);
//       return this.sendSuccess(res, snapshot ?? { clinicId, averageMinutes: 0 });
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }

//   public async updateSnapshot(req: Request, res: Response): Promise<Response> {
//     try {
//       if (!req.user) {
//         return this.sendUnauthorized(res);
//       }

//       const clinicId = req.params.clinicId;
//       const snapshot = await this.waitTimeService.update(
//         clinicId,
//         Number(req.body.averageMinutes ?? 0),
//         req.user,
//       );
//       return this.sendSuccess(res, snapshot);
//     } catch (error) {
//       return this.sendError(res, error as Error);
//     }
//   }
// }


// import type { Request, Response } from "express";
// import { QueueService } from "../services/queueService";

// export class WaitTimeController {
//   constructor(private queue: QueueService) {}

//   async getEstimate(req: Request, res: Response) {
//     try {
//       const clinicId = req.params.clinicId;
//       const snapshot = await this.queue.getMergedQueueWithEta(clinicId);
//       return res.json({ snapshot });
//     } catch (err) {
//       console.error(err);
//       return res.status(500).json({ error: "Server error" });
//     }
//   }
// }



// src/controllers/waitTimeController.ts

import type { Request, Response } from "express";
import type { QueueService } from "../services/queueService";

/**
 * WaitTimeController
 *
 * Legacy-compatible controller for /api/wait-times routes.
 * It no longer talks to WaitTimeService directly – instead it
 * uses QueueService.getMergedQueueWithEta() to return a
 * per-patient ETA snapshot for a clinic.
 */
export class WaitTimeController {
  constructor(private queue: QueueService) {}

  /**
   * GET /api/wait-times/:clinicId
   *
   * Returns the merged queue (walk-ins + appointments) with ETA
   * for each patient. Frontend sees this as the "wait time snapshot".
   */
  async getSnapshot(req: Request, res: Response) {
    try {
      const clinicId = req.params.clinicId;
      const snapshot = await this.queue.getMergedQueueWithEta(clinicId);
      return res.json(snapshot);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("WaitTimeController.getSnapshot failed:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }

  /**
   * PUT /api/wait-times/:clinicId
   *
   * Historically this updated config (avg minutes per patient).
   * With the new engine we compute everything from live queue,
   * so we simply return the latest snapshot again.
   * (Keeps the API contract without changing UI behaviour.)
   */
  async updateSnapshot(req: Request, res: Response) {
    try {
      const clinicId = req.params.clinicId;
      const snapshot = await this.queue.getMergedQueueWithEta(clinicId);
      return res.json(snapshot);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("WaitTimeController.updateSnapshot failed:", err);
      return res.status(500).json({ error: "Server error" });
    }
  }
}
