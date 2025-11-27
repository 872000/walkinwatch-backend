import type {
  UserDTO,
  WaitTimeSnapshotDTO
} from '@walkinwatch/common/types';

import { ValidationError } from '../errors/validationError';
import type { WaitTimeRepository } from '../repositories/waitTimeRepository';
import type WebSocketManager from "@/websockets/websocketManager";

export class WaitTimeService {
  constructor(
    private waitTimeRepository: WaitTimeRepository,
    private websocketManager: WebSocketManager
  ) {}

   // ⭐ ADD THIS METHOD
  public async getSnapshot(clinicId: string): Promise<WaitTimeSnapshotDTO | null> {
    // return this.waitTimeRepository.findByClinic(clinicId);
    return this.waitTimeRepository.getByClinicId(clinicId);

  }

  public async update(
    clinicId: string,
    averageMinutes: number,
    user: UserDTO,
  ): Promise<WaitTimeSnapshotDTO> {

    if (Number.isNaN(averageMinutes)) {
      throw new ValidationError('Average minutes must be numeric');
    }

    const normalized = Math.max(0, Math.round(averageMinutes));

    const snapshot = await this.waitTimeRepository.upsert(clinicId, {
      averageMinutes: normalized,
      updatedBy: user.id,
    });

    // 🔥 Realtime push
    this.websocketManager.broadcastToClinic(clinicId, {
      type: "WAIT_TIME_UPDATED",
      data: snapshot
    });

    return snapshot;
  }
}
