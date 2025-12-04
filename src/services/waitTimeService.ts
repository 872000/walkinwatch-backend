// import type {
//   UserDTO,
//   WaitTimeSnapshotDTO,
// } from "@walkinwatch/common/types";

// import { ValidationError } from "../errors/validationError";
// import type { WaitTimeRepository } from "../repositories/waitTimeRepository";
// import type WebSocketManager from "@/websockets/websocketManager";
// import type { QueueService } from "./queueService";

// export class WaitTimeService {
//   constructor(
//     private waitTimeRepository: WaitTimeRepository,
//     private websocketManager: WebSocketManager,
//     private queueService?: QueueService, // optional DI for auto recompute
//   ) {}

//   /** Read current snapshot for a clinic */
//   public async getSnapshot(
//     clinicId: string,
//   ): Promise<WaitTimeSnapshotDTO | null> {
//     return this.waitTimeRepository.getByClinicId(clinicId);
//   }
  

//   /** Manual admin update from portal */
//   public async update(
//     clinicId: string,
//     averageMinutes: number,
//     user: UserDTO,
//   ): Promise<WaitTimeSnapshotDTO> {
//     if (Number.isNaN(averageMinutes)) {
//       throw new ValidationError("Average minutes must be numeric");
//     }

//     const normalized = Math.max(0, Math.round(averageMinutes));

//     const snapshot = await this.waitTimeRepository.upsert(clinicId, {
//       averageMinutes: normalized,
//       updatedBy: user.id,
//     });

//     this.websocketManager.broadcastToClinic(clinicId, {
//       type: "WAIT_TIME_UPDATED",
//       data: snapshot,
//     });

//     return snapshot;
//   }

//   /**
//    * Auto recompute based on live merged queue with ETA.
//    * Uses max ETA in queue as the clinic level wait time.
//    */
//   public async recomputeForClinic(clinicId: string) {
//     if (!this.queueService) {
//       // If no queue service injected just bail out
//       return this.getSnapshot(clinicId);
//     }

//     const queueWithEta =
//       await this.queueService.getMergedQueueWithEta(clinicId);

//     const maxEta = queueWithEta.reduce(
//       (max, item) => Math.max(max, item.etaMinutes),
//       0,
//     );

//     const snapshot = await this.waitTimeRepository.upsert(clinicId, {
//       averageMinutes: maxEta,
//       updatedBy: "system-auto",
//     });

//     this.websocketManager.broadcastToClinic(clinicId, {
//       type: "WAIT_TIME_UPDATED",
//       data: snapshot,
//     });

//     return snapshot;
//   }
// }


//Version #2:

// import type { Db } from "mongodb";
// import type { WalkInTicketDTO } from "@walkinwatch/common/types";

// import { WaitTimeRepository } from "../repositories/waitTimeRepository";
// import { WalkInRepository } from "../repositories/walkInRepository";
// import { AppointmentRepository } from "../repositories/appointmentRepository";

// import { DEFAULT_MINUTES_PER_UNIT } from "./waitTimeEngine";
// import { QueueService } from "./queueService";
// import { NotificationService } from "../services/notificationService";
// import WebSocketManager from "../websockets/websocketManager";

// const notifier = new NotificationService();

// export class WaitTimeService {
//   constructor(
//     private repo: WaitTimeRepository,
//     private ws: WebSocketManager,
//     private queueService: QueueService,
//     private walkInRepo: WalkInRepository, // injected in App.ts
//   ) {}

//   /**
//    * Send SMS to #2 in line once.
//    * queue = MergedQueueItem[]  (NOT walk-in DTOs!)
//    */
//   private async notifyNearFront(queue: any[]) {
//     if (queue.length < 2) return;

//     const second = queue[1];

//     // Need full walk-in doc (MergedQueueItem does NOT include contactInfo)
//     const full = await this.walkInRepo.findById(second.id);
//     if (!full) return;

//     if (!full.contactInfo) return;
//     if ((full as any).notifiedNearFront) return;

//     const msg = `You're near the front of the queue at clinic ${full.clinicId}. Please be ready.`;

//     try {
//       await notifier.sendSMS(full.contactInfo, msg);
//       await this.walkInRepo.updateFlags(full.id, {
//         notifiedNearFront: true,
//       });
//     } catch (err) {
//       console.error("Failed to send near-front SMS:", err);
//     }
//   }

//   /**
//    * Recompute clinic wait times.
//    */
//   public async recomputeForClinic(clinicId: string) {
//     const queue = await this.queueService.getMergedQueue(clinicId);

//     let cumulativeUnits = 0;
//     const now = Date.now();

//     const results: {
//       clinicId: string;
//       ticketId: string;
//       etaMinutes: number;
//       etaAt: string;
//     }[] = [];

//     for (const entry of queue) {
//       const etaMinutes = Math.round(
//         cumulativeUnits * DEFAULT_MINUTES_PER_UNIT,
//       );
//       const etaAt = new Date(now + etaMinutes * 60_000).toISOString();

//       results.push({
//         clinicId,
//         ticketId: entry.id,
//         etaMinutes,
//         etaAt,
//       });

//       // Increase cumulative wait weight
//       cumulativeUnits += this.queueService["weightForItem"](entry);
//     }

//     // Save ETAs to DB
//     await this.repo.removeWaitTimesForClinic(clinicId);
//     for (const r of results) {
//       await this.repo.setWaitTime(
//         r.clinicId,
//         r.ticketId,
//         r.etaMinutes,
//         r.etaAt,
//       );
//     }

//     // Broadcast snapshot to UI
//     this.ws.broadcast("WAIT_TIME_SNAPSHOT", {
//       clinicId,
//       waitTimes: results,
//     });

//     // Notify the second person in line
//     await this.notifyNearFront(queue);
//   }

//   /**
//    * Get ETA for a single ticket.
//    */
//   public async getEta(clinicId: string, ticketId: string) {
//     const map = await this.repo.getClinicWaitTimes(clinicId);
//     return map[ticketId] ?? null;
//   }
// }

// export default WaitTimeService;


//Version #3:

// src/services/waitTimeService.ts

import type { WalkInTicketDTO } from "@walkinwatch/common/types";

import { DEFAULT_MINUTES_PER_UNIT } from "./waitTimeEngine";
import type { MergedQueueItem } from "./queueService";
import { QueueService } from "./queueService";

import { WaitTimeRepository } from "../repositories/waitTimeRepository";
import { WalkInRepository } from "../repositories/walkInRepository";
import WebSocketManager from "../websockets/websocketManager";
import { NotificationService } from "../services/notificationService";

const notifier = new NotificationService();

export class WaitTimeService {
  constructor(
    private repo: WaitTimeRepository,
    private ws: WebSocketManager,
    private queueService: QueueService,
    // optional – App.ts can keep passing only 3 args
    private walkInRepo?: WalkInRepository,
  ) {}

  /**
   * Helper: send SMS to the *second* walk-in in queue (if any).
   * We re-load the ticket from WalkInRepository so we can see
   * contact info and the notifiedNearFront flag.
   */
  private async notifyNearFront(queue: MergedQueueItem[]) {
    if (!this.walkInRepo) return;
    if (queue.length < 2) return;

    const second = queue[1];

    // Only makes sense for real walk-ins
    if (second.sourceType !== "WALK_IN") return;

    const ticket: WalkInTicketDTO | null = await this.walkInRepo.findById(
      second.id,
    );
    if (!ticket) return;

    // No contact info → nothing to send
    if (!ticket.contactInfo) return;

    // Already notified
    if ((ticket as any).notifiedNearFront) return;

    const msg = `You're near the front of the queue at clinic ${ticket.clinicId}. Please be ready.`;

    try {
      await notifier.sendSMS(ticket.contactInfo, msg);
      await this.walkInRepo.updateFlags(ticket.id, { notifiedNearFront: true });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Failed to send near-front SMS:", err);
    }
  }

  /**
   * Recompute estimated wait times for a clinic based on the
   * merged queue (walk-ins + checked-in appointments).
   *
   * This:
   *  - computes per-ticket ETA (in memory)
   *  - derives an averageMinutes value and upserts it via WaitTimeRepository
   *  - broadcasts a WAIT_TIME_SNAPSHOT event on the existing WS channel
   *  - optionally sends “near front” SMS to the 2nd patient
   */
  public async recomputeForClinic(clinicId: string, updatedBy = "system-auto") {
    const queue = await this.queueService.getMergedQueue(clinicId);

    const now = Date.now();
    let cumulativeUnits = 0;

    const results: {
      clinicId: string;
      ticketId: string;
      etaMinutes: number;
      etaAt: string;
    }[] = [];

    for (const entry of queue) {
      const etaMinutes = Math.round(
        cumulativeUnits * DEFAULT_MINUTES_PER_UNIT,
      );
      const etaAt = new Date(now + etaMinutes * 60_000).toISOString();

      results.push({
        clinicId,
        ticketId: entry.id,
        etaMinutes,
        etaAt,
      });

      // Re-use QueueService's weighting logic via index access
      const weight = (this.queueService as any)["weightForItem"](
        entry as MergedQueueItem,
      );
      cumulativeUnits += weight;
    }

    // -----------------------------
    // 1) Persist *average* wait time
    // -----------------------------
    const averageMinutes =
      results.length === 0
        ? 0
        : Math.round(
            results.reduce((sum, r) => sum + r.etaMinutes, 0) /
              results.length,
          );

    await this.repo.upsert(clinicId, {
      averageMinutes,
      updatedBy,
    });

    // -----------------------------
    // 2) Broadcast snapshot to UI
    // -----------------------------
    try {
      this.ws.broadcastRaw(
        JSON.stringify({
          type: "WAIT_TIME_SNAPSHOT",
          clinicId,
          waitTimes: results,
        }),
      );
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Failed to broadcast WAIT_TIME_SNAPSHOT:", err);
    }

    // -----------------------------
    // 3) Notify the second person in line (optional)
    // -----------------------------
    await this.notifyNearFront(queue);
  }

  /**
   * Get ETA for a single ticket from the *current* merged queue.
   * This does NOT hit Mongo; it recomputes on the fly so it always
   * reflects the latest state.
   */
  public async getEta(
    clinicId: string,
    ticketId: string,
  ): Promise<{
    clinicId: string;
    ticketId: string;
    etaMinutes: number;
    etaAt: string;
  } | null> {
    const queueWithEta = await this.queueService.getMergedQueueWithEta(
      clinicId,
    );

    const entry = queueWithEta.find((x) => x.id === ticketId);
    if (!entry) return null;

    return {
      clinicId,
      ticketId,
      etaMinutes: entry.etaMinutes,
      etaAt: entry.etaAt,
    };
  }

  /**
   * Convenience wrapper for the simple averageMinutes snapshot
   * stored in Mongo (used by any existing UI that shows the
   * “average wait time” for a clinic).
   */
  public async getClinicSnapshot(clinicId: string) {
    return this.repo.getByClinicId(clinicId);
  }
}

export default WaitTimeService;
