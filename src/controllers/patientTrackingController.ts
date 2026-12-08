import type { Request, Response } from 'express';

import type { WalkInRepository } from '../repositories/walkInRepository';
import type { QueueService } from '../services/queueService';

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
        return res.status(404).json({ error: 'Not found' });
      }

      // 2. Load merged queue with ETA for this clinic
      const queue = await this.queue.getMergedQueueWithEta(ticket.clinicId);

      // 3. Find this patient in that queue
      const entry = queue.find((x) => x.id === ticket.id);
      if (!entry) {
        // They’re no longer in the active queue → treated as done
        return res.json({
          patientName: ticket.patientName,
          status: 'DONE',
          message: 'Your visit is complete',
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
      return res.status(500).json({ error: 'Server error' });
    }
  }
}
