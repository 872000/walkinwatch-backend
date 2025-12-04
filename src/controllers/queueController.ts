// import type { Request, Response } from "express";
// import { QueueService } from "../services/queueService";


// export class QueueController {
//   private service = new QueueService();

//   getMergedQueue = async (req: Request, res: Response) => {
//     try {
//       const clinicId = req.params.clinicId;
//       const list = await this.service.getMergedQueue(clinicId);
//       return res.json(list);
//     } catch (e: any) {
//       console.error("Merged queue error:", e);
//       return res.status(500).json({ error: e.message });
//     }
//   };
// }

// const queueService = new QueueService(/* deps */);

// export async function getClinicQueueWithEta(req: Request, res: Response) {
//   const { clinicId } = req.params;
//   const queue = await queueService.getMergedQueueWithEta(clinicId);
//   res.json(queue);
// }

//Version #2:

// import type { Request, Response } from "express";
// import { QueueService } from "../services/queueService";

// export class QueueController {
//   private service = new QueueService();

//   // Old merged queue (no ETA) — still useful for admin UI
//   getMergedQueue = async (req: Request, res: Response) => {
//     try {
//       const clinicId = req.params.clinicId;
//       const list = await this.service.getMergedQueue(clinicId);
//       return res.json(list);
//     } catch (e: any) {
//       console.error("Merged queue error:", e);
//       return res.status(500).json({ error: e.message });
//     }
//   };
// }


//Version #2:

import type { Request, Response } from "express";
import { QueueService } from "../services/queueService";

const queueService = new QueueService();

export class QueueController {
  // Legacy merged queue without ETA (still useful for admin UI)
  getMergedQueue = async (req: Request, res: Response) => {
    try {
      const clinicId = req.params.clinicId;
      const list = await queueService.getMergedQueue(clinicId);
      return res.json(list);
    } catch (e: any) {
      console.error("Merged queue error:", e);
      return res.status(500).json({ error: e.message });
    }
  };
}

/**
 * Used by /clinics/:clinicId/queue-with-eta
 */
export async function getClinicQueueWithEta(
  req: Request,
  res: Response,
) {
  try {
    const { clinicId } = req.params;
    const queue = await queueService.getMergedQueueWithEta(clinicId);
    return res.json(queue);
  } catch (e: any) {
    console.error("Queue with ETA error:", e);
    return res.status(500).json({ error: e.message });
  }
}
