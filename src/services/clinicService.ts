import type { ClinicDTO } from '@walkinwatch/common/types';

import { ValidationError } from '../errors/validationError';
import type { ClinicRepository } from '../repositories/clinicRepository';

export class ClinicService {
  constructor(private clinicRepository: ClinicRepository) {}

  public async listActiveClinics(): Promise<ClinicDTO[]> {
    return this.clinicRepository.findActive();
  }

  public async getClinic(id: string): Promise<ClinicDTO | null> {
    return this.clinicRepository.findById(id);
  }

  public async ensureClinicExists(id: string): Promise<void> {
    const normalizedId = id.trim();
    if (!normalizedId) {
      throw new ValidationError('clinicId is required');
    }
    const exists = await this.clinicRepository.existsActive(normalizedId);
    if (!exists) {
      throw new ValidationError(`Clinic ${normalizedId} is not recognized or inactive.`);
    }
  }
}
