// import type { WalkInPriority, WalkInStatus } from "@walkinwatch/common/types";
// import type { Db } from "mongodb";

// import { WalkInRepository } from "../repositories/walkInRepository";
// import { AppointmentRepository } from "../repositories/appointmentRepository";
// import {
//   WAIT_TIME_WEIGHTS,
//   DEFAULT_MINUTES_PER_UNIT,
// } from "./waitTimeEngine";

// declare global {
//   // Extend global scope with a typed Mongo DB connection
//   // eslint-disable-next-line no-var
//   var db: Db;
// }

// export interface MergedQueueItem {
//   id: string;
//   clinicId: string;
//   sourceType: "WALK_IN" | "APPOINTMENT";
//   priority: WalkInPriority;
//   status: WalkInStatus;
//   issuedAt: Date;
//   patientName: string;
//   token?: string | null;
//   tokenNumber?: number | null;
//   slotId?: string | null;
// }

// export interface MergedQueueItemWithEta extends MergedQueueItem {
//   position: number;   // 1-based index in queue
//   etaMinutes: number; // time until seen
//   etaAt: string;      // ISO timestamp when likely to be seen
// }

// export class QueueService {
//   constructor(
//     private walkins: WalkInRepository = new WalkInRepository(global.db),
//     private appts: AppointmentRepository = new AppointmentRepository(global.db),
//   ) {}

//   private weightForItem(item: MergedQueueItem): number {
//     if (item.sourceType === "APPOINTMENT") {
//       return WAIT_TIME_WEIGHTS.APPOINTMENT;
//     }
//     if (item.priority === "URGENT") {
//       return WAIT_TIME_WEIGHTS.WALK_IN_URGENT;
//     }
//     return WAIT_TIME_WEIGHTS.WALK_IN_STANDARD;
//   }

//   /**
//    * Step 4 — merged queue: walk-ins + checked-in appointments.
//    * Ordering must match what the front-end expects.
//    */
//   public async getMergedQueue(
//     clinicId: string,
//   ): Promise<MergedQueueItem[]> {
//     const walkins = await this.walkins.findByClinic(clinicId);
//     const appointments = await this.appts.findCheckedIn(clinicId);

//     const normalizedAppointments: MergedQueueItem[] = appointments.map(
//       (a: any) => ({
//         id: a.id,
//         clinicId: a.clinicId,
//         patientName: a.patientName,
//         // `reason` is not in the base interface but harmless to keep on the object
//         reason: a.reason,
//         priority: (a.priority ?? "STANDARD") as WalkInPriority,
//         status: "WAITING" as WalkInStatus,
//         issuedAt: new Date(a.checkedInAt),
//         slotId: a.slotId,
//         sourceType: "APPOINTMENT" as const,
//         token: null,
//         tokenNumber: null,
//       }),
//     );

//     const normalizedWalkins: MergedQueueItem[] = walkins.map((w: any) => ({
//       ...w,
//       sourceType: (w.sourceType ?? "WALK_IN") as "WALK_IN" | "APPOINTMENT",
//     }));

//     return [...normalizedAppointments, ...normalizedWalkins].sort((a, b) => {
//       if (a.priority === "URGENT" && b.priority !== "URGENT") return -1;
//       if (b.priority === "URGENT" && a.priority !== "URGENT") return 1;

//       return (
//         new Date(a.issuedAt).getTime() -
//         new Date(b.issuedAt).getTime()
//       );
//     });
//   }

//   /**
//    * Step 6 — merged queue with per-patient ETA.
//    */
//   public async getMergedQueueWithEta(
//     clinicId: string,
//   ): Promise<MergedQueueItemWithEta[]> {
//     const baseQueue = await this.getMergedQueue(clinicId);

//     const now = Date.now();
//     let cumulativeUnits = 0;
//     const withEta: MergedQueueItemWithEta[] = [];

//     baseQueue.forEach((item, index) => {
//       const weight = this.weightForItem(item);

//       const etaUnits = cumulativeUnits;
//       const etaMinutes = Math.round(
//         etaUnits * DEFAULT_MINUTES_PER_UNIT,
//       );
//       const etaAt = new Date(now + etaMinutes * 60_000).toISOString();

//       withEta.push({
//         ...item,
//         position: index + 1,
//         etaMinutes,
//         etaAt,
//       });

//       cumulativeUnits += weight;
//     });

//     return withEta;
//   }
// }


import type { WalkInPriority, WalkInStatus } from "@walkinwatch/common/types";
import type { Db } from "mongodb";

import { WalkInRepository } from "../repositories/walkInRepository";
import { AppointmentRepository } from "../repositories/appointmentRepository";
import {
  WAIT_TIME_WEIGHTS,
  DEFAULT_MINUTES_PER_UNIT,
} from "./waitTimeEngine";
import { tokenFlowHub } from "../realtime/tokenFlowHub";
import { NotificationService } from "./notificationService";

const notifier = new NotificationService();

declare global {
  // Extend global scope with a typed Mongo DB connection
  // eslint-disable-next-line no-var
  var db: Db;
}

export interface MergedQueueItem {
  id: string;
  clinicId: string;
  sourceType: "WALK_IN" | "APPOINTMENT";
  priority: WalkInPriority;
  status: WalkInStatus;
  issuedAt: Date;
  patientName: string;
  token?: string | null;
  tokenNumber?: number | null;
  slotId?: string | null;

  // Optional additional fields coming from WalkInTicketDTO
  contactInfo?: string | null;
  notifiedNearFront?: boolean;
}

export interface MergedQueueItemWithEta extends MergedQueueItem {
  position: number;   // 1-based index in queue
  etaMinutes: number; // time until seen
  etaAt: string;      // ISO timestamp when likely to be seen
}

export class QueueService {
  constructor(
    private walkins: WalkInRepository = new WalkInRepository(global.db),
    private appts: AppointmentRepository = new AppointmentRepository(global.db),
  ) {}

  private weightForItem(item: MergedQueueItem): number {
    if (item.sourceType === "APPOINTMENT") {
      return WAIT_TIME_WEIGHTS.APPOINTMENT;
    }
    if (item.priority === "URGENT") {
      return WAIT_TIME_WEIGHTS.WALK_IN_URGENT;
    }
    return WAIT_TIME_WEIGHTS.WALK_IN_STANDARD;
  }

  /**
   * Step 4 — merged queue: walk-ins + checked-in appointments.
   * Ordering must match what the front-end expects.
   */
  public async getMergedQueue(
    clinicId: string,
  ): Promise<MergedQueueItem[]> {
    const walkins = await this.walkins.findByClinic(clinicId);
    const appointments = await this.appts.findCheckedIn(clinicId);

    const normalizedAppointments: MergedQueueItem[] = appointments.map(
      (a: any) => ({
        id: a.id,
        clinicId: a.clinicId,
        patientName: a.patientName,
        // `reason` is not in the base interface but harmless to keep on the object
        reason: a.reason,
        priority: (a.priority ?? "STANDARD") as WalkInPriority,
        status: "WAITING" as WalkInStatus,
        issuedAt: new Date(a.checkedInAt),
        slotId: a.slotId,
        sourceType: "APPOINTMENT" as const,
        token: null,
        tokenNumber: null,
        contactInfo: a.contactInfo ?? null,
        notifiedNearFront: false,
      }),
    );

    const normalizedWalkins: MergedQueueItem[] = walkins.map((w: any) => ({
      ...w,
      sourceType: (w.sourceType ?? "WALK_IN") as "WALK_IN" | "APPOINTMENT",
    }));

    return [...normalizedAppointments, ...normalizedWalkins].sort((a, b) => {
      if (a.priority === "URGENT" && b.priority !== "URGENT") return -1;
      if (b.priority === "URGENT" && a.priority !== "URGENT") return 1;

      return (
        new Date(a.issuedAt).getTime() -
        new Date(b.issuedAt).getTime()
      );
    });
  }

  /**
   * Internal helper — send "near front" SMS to #2 in queue once.
   */
  private async notifyNearFront(
    queue: MergedQueueItemWithEta[],
  ): Promise<void> {
    if (queue.length < 2) return;

    const second = queue[1];

    const contact = (second as any).contactInfo as string | undefined;
    const alreadyFlagged = (second as any).notifiedNearFront as
      | boolean
      | undefined;

    if (!contact) return;
    if (alreadyFlagged) return;
    if (second.sourceType !== "WALK_IN") return; // only for walk-ins

    const msg = `You're near the front of the queue at clinic ${second.clinicId}. Please be ready.`;

    try {
      await notifier.sendSMS(contact, msg);
      await this.walkins.updateFlags(second.id, { notifiedNearFront: true });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Failed to send near-front SMS:", err);
    }
  }

  /**
   * Step 6 — merged queue with per-patient ETA.
   */
  public async getMergedQueueWithEta(
    clinicId: string,
  ): Promise<MergedQueueItemWithEta[]> {
    const baseQueue = await this.getMergedQueue(clinicId);

    const now = Date.now();
    let cumulativeUnits = 0;
    const withEta: MergedQueueItemWithEta[] = [];

    baseQueue.forEach((item, index) => {
      const weight = this.weightForItem(item);

      const etaUnits = cumulativeUnits;
      const etaMinutes = Math.round(
        etaUnits * DEFAULT_MINUTES_PER_UNIT,
      );
      const etaAt = new Date(now + etaMinutes * 60_000).toISOString();

      withEta.push({
        ...item,
        position: index + 1,
        etaMinutes,
        etaAt,
      });

      cumulativeUnits += weight;
    });

    // Step 8a — near-front SMS (idempotent via notifiedNearFront flag)
    await this.notifyNearFront(withEta);

    // Step 7 — broadcast full queue-with-ETA snapshot for real-time UI
    try {
      tokenFlowHub.broadcast({
        type: "QUEUE_SNAPSHOT",
        clinicId,
        payload: withEta,
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("QUEUE_SNAPSHOT broadcast failed:", err);
    }

    return withEta;
  }
}
