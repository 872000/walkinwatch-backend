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
