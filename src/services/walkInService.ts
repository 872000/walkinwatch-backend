import type {
  CreateWalkInDTO,
  WalkInStatus,
  WalkInTicketDTO,
} from '@walkinwatch/common/types';

import type { WalkInRepository } from '@/repositories/walkInRepository';
import type WebSocketManager from '@/websockets/websocketManager';

export class WalkInService {
  constructor(
    private repo: WalkInRepository,
    private _wsManager?: WebSocketManager,
  ) {}

  /** WS shortcut */
  private broadcast(clinicId: string, event: any) {
    try {
      this._wsManager?.broadcastToClinic(clinicId, event);
    } catch (err) {
      console.error('WS broadcast failed:', err);
    }
  }
  private async broadcastSnapshot(clinicId: string) {
    const snapshot = await this.repo.findByClinic(clinicId);

    // Notify patients when queue changes
    const queue = await this.repo.findByClinic(clinicId);

    const progressList = this.evaluateProgress(queue);
    await this.evaluateProgressNotifications(progressList, clinicId);


    this.broadcast(clinicId, {
      type: 'QUEUE_SNAPSHOT',
      payload: snapshot,
    });
  }


  /**
 * STEP 1 — evaluates current patient positions in the queue
 */
  private evaluateProgress(unifiedQueue: any[]) {
    return unifiedQueue.map((item, index) => ({
      id: item.id,
      position: index,
      priority: item.priority,
      ticket: item,
    }));
  }

  // --------------------------------------------------
  // STEP — Patient Notification Engine (PMP-95)
  // --------------------------------------------------
  /**
 * STEP 15 — Broadcast near-front + ready events
 */
  private async evaluateProgressNotifications(list: any[], clinicId: string) {
    for (const p of list) {
    // When patient moves to 2nd in queue (index 1)
      if (p.position === 1) {
        this.broadcast(clinicId, {
          type: 'PATIENT_NEAR_FRONT',
          data: {
            ticketId: p.id,
            position: p.position,
          },
        });
      }

      // When patient becomes first (index 0)
      if (p.position === 0) {
        this.broadcast(clinicId, {
          type: 'PATIENT_READY',
          data: {
            ticketId: p.id,
            position: p.position,
          },
        });
      }
    }
  }

  /** GET list of walk-ins */
  list(clinicId: string): Promise<WalkInTicketDTO[]> {
    return this.repo.findByClinic(clinicId);
  }

  // --------------------------------------------------
  // CREATE
  // --------------------------------------------------
  async create(
    data: CreateWalkInDTO,
    user: { email?: string } | null,
  ): Promise<WalkInTicketDTO> {
    const created = await this.repo.create({
      ...data,
      issuedBy: user?.email ?? 'system',
    });

    this.broadcast(created.clinicId, {
      type: 'WALKIN_CREATED',
      data: created,
    });

    await this.broadcastSnapshot(created.clinicId);
    return created;
  }

  // --------------------------------------------------
  // UPDATE
  // New signature: update(id body)
  // --------------------------------------------------
  async update(
    id: string,
    body: { status: WalkInStatus },
  ): Promise<WalkInTicketDTO | null> {
    const updated = await this.repo.updateStatus(id, body.status);
    if (!updated) return null;

    this.broadcast(updated.clinicId, {
      type: 'WALKIN_UPDATED',
      data: updated,
    });

    await this.broadcastSnapshot(updated.clinicId);
    return updated;
  }

  // --------------------------------------------------
  // REMOVE
  // New signature: remove(id)
  // --------------------------------------------------
  async remove(id: string): Promise<boolean> {
    const existing = await this.repo.findById(id);
    if (!existing) return false;

    const removed = await this.repo.softRemove(id);

    if (removed) {
      this.broadcast(existing.clinicId, {
        type: 'WALKIN_DELETED',
        data: { id },
      });

      await this.broadcastSnapshot(existing.clinicId);
    }

    return removed;
  }

  // --------------------------------------------------
  // CALL NEXT
  // New signature: callNext(clinicId)
  // --------------------------------------------------
  // async callNext(clinicId: string): Promise<WalkInTicketDTO | null> {
  //   const tickets = await this.repo.findByClinic(clinicId);
  //   const next = tickets.find((t) => t.status === "WAITING");

  //   if (!next) return null;

  //   const updated = await this.repo.updateStatus(next.id, "CALLED");

  //   if (updated) {
  //     this.broadcast(clinicId, {
  //       type: "CALL_NEXT",
  //       data: updated,
  //     });

  //     await this.broadcastSnapshot(clinicId);
  //   }

  //   return updated;
  // }

  async callNext(clinicId: string): Promise<WalkInTicketDTO | null> {
  // 1. Load queue
    const tickets = await this.repo.findByClinic(clinicId);

    // 2. Pick first waiting
    const next = tickets.find((t) => t.status === 'WAITING');
    if (!next) return null;

    // 3. Update DB
    const updated = await this.repo.updateStatus(next.id, 'CALLED');
    if (!updated) return null;

    // 4. Broadcast CALL_NEXT event
    this.broadcast(clinicId, {
      type: 'CALL_NEXT',
      data: updated,
    });

    // 5. Refresh queue snapshot + trigger PMP-95 notifications
    await this.broadcastSnapshot(clinicId);

    return updated;
  }

}
