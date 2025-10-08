import {
  UpdateWaitTimeDTO,
  UserDTO,
  WaitTimeSnapshotDTO,
} from '@walkinwatch/common/types';

import { ValidationError } from '../errors/validationError';
import { WaitTimeRepository } from '../repositories/waitTimeRepository';

export class WaitTimeService {
  constructor(private waitTimeRepository: WaitTimeRepository) {}

  public async getSnapshot(clinicId: string): Promise<WaitTimeSnapshotDTO | null> {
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

    return this.waitTimeRepository.upsert(clinicId, {
      averageMinutes: normalized,
      updatedBy: user.id,
    });
  }
}
