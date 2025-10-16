import type { ClinicDTO } from '@walkinwatch/common/types';

import type { AppointmentRepository } from '../../repositories/appointmentRepository';
import type { ClinicRepository } from '../../repositories/clinicRepository';
import { createTestAppointment } from '../../test/helpers';
import { ClinicService } from '../clinicService';

const createBaseClinic = (): ClinicDTO => {
  return {
    id: 'clinic-1',
    code: 'clinic-1',
    name: 'Clinic One',
    timezone: 'America/Toronto',
    phoneNumber: null,
    addressLine1: null,
    addressLine2: null,
    city: null,
    province: null,
    postalCode: null,
    country: null,
    isActive: true,
    createdAt: new Date('2024-01-01T00:00:00.000Z'),
    updatedAt: new Date('2024-01-01T00:00:00.000Z'),
    metadata: {
      availableTimeSlots: [
        {
          date: '2030-12-10T13:00:00.000Z',
          time: '8:00 AM',
          isAvailable: true,
        },
        {
          date: '2030-12-10T13:30:00.000Z',
          time: '8:30 AM',
          isAvailable: false,
        },
      ],
    },
  };
};

describe('ClinicService', () => {
  let clinicRepository: jest.Mocked<Pick<ClinicRepository, 'findActive' | 'findById' | 'existsActive'>>;
  let appointmentRepository: jest.Mocked<Pick<AppointmentRepository, 'findByClinicIdAndDateRange'>>;
  let service: ClinicService;
  let baseClinic: ClinicDTO;

  beforeEach(() => {
    baseClinic = createBaseClinic();
    clinicRepository = {
      findActive: jest.fn(),
      findById: jest.fn(),
      existsActive: jest.fn(),
    } as unknown as jest.Mocked<Pick<ClinicRepository, 'findActive' | 'findById' | 'existsActive'>>;

    appointmentRepository = {
      findByClinicIdAndDateRange: jest.fn(),
    } as unknown as jest.Mocked<Pick<AppointmentRepository, 'findByClinicIdAndDateRange'>>;

    service = new ClinicService(
      clinicRepository as unknown as ClinicRepository,
      appointmentRepository as unknown as AppointmentRepository,
      5000,
    );
  });

  it('marks slots as unavailable when active appointments exist for the same time', async () => {
    clinicRepository.findActive.mockResolvedValue([baseClinic]);
    appointmentRepository.findByClinicIdAndDateRange.mockResolvedValue([
      createTestAppointment({
        clinicId: baseClinic.id,
        startTime: new Date('2030-12-10T13:00:00.000Z'),
        status: 'SCHEDULED',
      }),
    ]);

    const [clinic] = await service.listActiveClinics();

    expect(clinic.metadata?.availableTimeSlots?.[0]?.isAvailable).toBe(false);
    expect(clinic.metadata?.availableTimeSlots?.[1]?.isAvailable).toBe(false);
    expect(clinic.metadata?.bookingHorizonDays).toBe(5000);
    expect(appointmentRepository.findByClinicIdAndDateRange).toHaveBeenCalledWith(
      baseClinic.id,
      expect.any(Date),
      expect.any(Date),
    );
  });

  it('normalizes timezone differences between slots and appointments', async () => {
    clinicRepository.findActive.mockResolvedValue([
      {
        ...baseClinic,
        metadata: {
          availableTimeSlots: [
            {
              date: '2030-12-10T09:00:00.000Z',
              time: '9:00 AM',
              isAvailable: true,
            },
          ],
        },
      },
    ]);
    appointmentRepository.findByClinicIdAndDateRange.mockResolvedValue([
      createTestAppointment({
        clinicId: baseClinic.id,
        startTime: new Date('2030-12-10T14:00:00.000Z'),
        status: 'SCHEDULED',
      }),
    ]);

    const [clinic] = await service.listActiveClinics();

    expect(clinic.metadata?.availableTimeSlots?.[0]?.isAvailable).toBe(false);
    expect(clinic.metadata?.bookingHorizonDays).toBe(5000);
    expect(appointmentRepository.findByClinicIdAndDateRange).toHaveBeenCalledWith(
      baseClinic.id,
      expect.any(Date),
      expect.any(Date),
    );
  });

  it('does not query appointments when clinics have no slots', async () => {
    clinicRepository.findActive.mockResolvedValue([
      {
        ...baseClinic,
        metadata: null,
      },
    ]);

    const clinics = await service.listActiveClinics();

    expect(clinics[0].metadata?.availableTimeSlots).toEqual([]);
    expect(clinics[0].metadata?.bookingHorizonDays).toBe(5000);
    expect(appointmentRepository.findByClinicIdAndDateRange).not.toHaveBeenCalled();
  });

  it('filters out slots beyond the configured booking horizon', async () => {
    const shortHorizonService = new ClinicService(
      clinicRepository as unknown as ClinicRepository,
      appointmentRepository as unknown as AppointmentRepository,
      1,
    );

    const now = Date.now();
    const withinHorizon = new Date(now + 12 * 60 * 60 * 1000).toISOString();
    const beyondHorizon = new Date(now + 5 * 24 * 60 * 60 * 1000).toISOString();

    clinicRepository.findActive.mockResolvedValue([
      {
        ...baseClinic,
        metadata: {
          availableTimeSlots: [
            { date: withinHorizon, time: 'Future Slot', isAvailable: true },
            { date: beyondHorizon, time: 'Too Far', isAvailable: true },
          ],
        },
      },
    ]);
    appointmentRepository.findByClinicIdAndDateRange.mockResolvedValue([]);

    const [clinic] = await shortHorizonService.listActiveClinics();

    expect(clinic.metadata?.availableTimeSlots).toHaveLength(1);
    expect(clinic.metadata?.availableTimeSlots?.[0]?.date).toBe(withinHorizon);
    expect(clinic.metadata?.bookingHorizonDays).toBe(1);
  });

  it('returns null when getClinic cannot find the clinic', async () => {
    clinicRepository.findById.mockResolvedValue(null);

    const clinic = await service.getClinic('missing');

    expect(clinic).toBeNull();
  });
});
