// // src/controllers/patientTrackingController.ts

// import type { Request, Response } from "express";
// import { QueueService } from "../services/queueService";
// import { WalkInRepository } from "../repositories/walkInRepository";
// import { AppointmentRepository } from "../repositories/appointmentRepository";

// // We can safely use global.db because your app sets it on startup
// const walkins = new WalkInRepository(global.db);
// const appts = new AppointmentRepository(global.db);
// const queueService = new QueueService(walkins, appts);

// export class PatientTrackingController {
//   /**
//    * GET /api/patient/:publicId/status
//    *
//    * Returns the current status + ETA for a patient based on their public tracking ID.
//    */
//   async getStatus(req: Request, res: Response) {
//     try {
//       const publicId = req.params.publicId;
//       if (!publicId) {
//         return res.status(400).json({ error: "Missing publicId" });
//       }

//       // 1) Find ticket by public tracking id
//       const ticket = await walkins.findByPublicId(publicId);
//       if (!ticket) {
//         return res.status(404).json({ error: "Not found" });
//       }

//       // 2) Get merged queue with ETA for that clinic
//       const queue = await queueService.getMergedQueueWithEta(ticket.clinicId);

//       // 3) Find this patient in the merged queue
//       const entry = queue.find((x) => x.id === ticket.id);

//       // If not found in queue, assume visit is complete / closed
//       if (!entry) {
//         return res.json({
//           patientName: ticket.patientName,
//           status: "DONE",
//           message: "Your visit is complete",
//           clinicId: ticket.clinicId,
//         });
//       }

//       return res.json({
//         patientName: ticket.patientName,
//         status: entry.status,
//         priority: entry.priority,
//         position: entry.position,
//         etaMinutes: entry.etaMinutes,
//         etaAt: entry.etaAt,
//         clinicId: entry.clinicId,
//       });
//     } catch (err: any) {
//       // eslint-disable-next-line no-console
//       console.error("PatientTrackingController.getStatus error:", err);
//       res.status(500).json({ error: "Server error" });
//     }
//   }
// }


//Version #2:

// import type { Request, Response } from "express";
// import { QueueService } from "../services/queueService";
// import { WalkInRepository } from "../repositories/walkInRepository";

// export class PatientTrackingController {
//   constructor(
//     private queue: QueueService,
//     private walkins: WalkInRepository
//   ) {}

//   async getStatus(req: Request, res: Response) {
//     try {
//       const publicId = req.params.publicId;

//       // 1. Find token by tracking ID
//       const ticket = await this.walkins.findByPublicId(publicId);
//       if (!ticket) {
//         return res.status(404).json({ error: "Not found" });
//       }

//       // 2. Load merged queue with ETA
//       const queue = await this.queue.getMergedQueueWithEta(ticket.clinicId);

//       // 3. Find this patient in that queue
//       const entry = queue.find((x) => x.id === ticket.id);

//       if (!entry) {
//         return res.json({
//           status: "DONE",
//           message: "Your visit is complete",
//         });
//       }

//       return res.json({
//         patientName: ticket.patientName,
//         status: entry.status,
//         priority: entry.priority,
//         position: entry.position,
//         etaMinutes: entry.etaMinutes,
//         etaAt: entry.etaAt,
//         clinicId: entry.clinicId,
//       });
//     } catch (err) {
//       console.error(err);
//       res.status(500).json({ error: "Server error" });
//     }
//   }
// }


//Version #3:

import type { Request, Response } from "express";
import { QueueService } from "../services/queueService";
import { WalkInRepository } from "../repositories/walkInRepository";

/**
 * Patient-facing tracking controller.
 * Given a public tracking id, returns current status & ETA.
 */
export class PatientTrackingController {
  constructor(
    private queue: QueueService,
    private walkins: WalkInRepository,
  ) {}

  async getStatus(req: Request, res: Response) {
    try {
      const publicId = req.params.publicId;

      // 1. Find token by public tracking ID
      const ticket = await this.walkins.findByPublicId(publicId);
      if (!ticket) {
        return res.status(404).json({ error: "Not found" });
      }

      // 2. Load merged queue with ETA for this clinic
      const queue = await this.queue.getMergedQueueWithEta(ticket.clinicId);

      // 3. Find this patient in that queue
      const entry = queue.find((x) => x.id === ticket.id);
      if (!entry) {
        // They’re no longer in the active queue → treated as done
        return res.json({
          patientName: ticket.patientName,
          status: "DONE",
          message: "Your visit is complete",
        });
      }

      // 4. Return patient-facing status payload
      return res.json({
        patientName: ticket.patientName,
        status: entry.status,
        priority: entry.priority,
        position: entry.position,
        etaMinutes: entry.etaMinutes,
        etaAt: entry.etaAt,
        clinicId: entry.clinicId,
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(err);
      return res.status(500).json({ error: "Server error" });
    }
  }
}
