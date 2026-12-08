import type { CreateAppointmentDTO } from '@walkinwatch/common/types';

import { ValidationError } from '../../errors/validationError';
import type { AppointmentRepository } from '../../repositories/appointmentRepository';
import type { WalkInRepository } from '../../repositories/walkInRepository';
import { createTestAppointment, createTestClinic, createTestUser } from '../../test/helpers';
import type WebSocketManager from '../../websockets/websocketManager';
import { AppointmentService, type AppointmentConfirmationNotifier, type ClinicAvailabilityPublisher } from '../appointmentService';
import type { ClinicService } from '../clinicService';
import type { WaitTimeService } from '../waitTimeService';


const futureISO = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();

describe('AppointmentService', () => {
  let repository: jest.Mocked<Pick<AppointmentRepository, 'create' | 'findByClinicId' | 'findByClinicIdForUser' | 'findByUserId' | 'findAll' | 'findActiveByClinicAndStartTimeForOwners' | 'hasActiveAppointment'>>;
  let clinicService: jest.Mocked<Pick<ClinicService, 'ensureClinicExists' | 'getClinic'>>;
  let walkInRepository: jest.Mocked<Pick<WalkInRepository, 'create'>>;
  let websocketManager: jest.Mocked<Pick<WebSocketManager, 'broadcastToClinic'>>;
  let waitTimeService: jest.Mocked<Pick<WaitTimeService, 'recomputeForClinic'>>;
  let clinicAvailabilityPublisher: jest.Mocked<ClinicAvailabilityPublisher>;
  let appointmentConfirmationNotifier: jest.Mocked<AppointmentConfirmationNotifier>;
  let service: AppointmentService;

  beforeEach(() => {
    repository = {
      create: jest.fn(),
      findByClinicId: jest.fn(),
      findByClinicIdForUser: jest.fn(),
      findByUserId: jest.fn(),
      findAll: jest.fn(),
      findActiveByClinicAndStartTimeForOwners: jest.fn().mockResolvedValue(null),
      hasActiveAppointment: jest.fn().mockResolvedValue(false),
    } as unknown as jest.Mocked<Pick<AppointmentRepository, 'create' | 'findByClinicId' | 'findByClinicIdForUser' | 'findByUserId' | 'findAll' | 'findActiveByClinicAndStartTimeForOwners' | 'hasActiveAppointment'>>;
    clinicService = {
      ensureClinicExists: jest.fn().mockResolvedValue(undefined),
      getClinic: jest.fn().mockResolvedValue(createTestClinic()),
    } as unknown as jest.Mocked<Pick<ClinicService, 'ensureClinicExists' | 'getClinic'>>;
    walkInRepository = {
      create: jest.fn(),
    } as unknown as jest.Mocked<Pick<WalkInRepository, 'create'>>;
    websocketManager = {
      broadcastToClinic: jest.fn(),
    } as unknown as jest.Mocked<Pick<WebSocketManager, 'broadcastToClinic'>>;
    waitTimeService = {
      recomputeForClinic: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<Pick<WaitTimeService, 'recomputeForClinic'>>;
    clinicAvailabilityPublisher = {
      notifyClinicAvailabilityChanged: jest.fn().mockResolvedValue(undefined),
    };
    appointmentConfirmationNotifier = {
      sendAppointmentConfirmation: jest.fn().mockResolvedValue(undefined),
    };
    service = new AppointmentService(
      repository as unknown as AppointmentRepository,
      clinicService as unknown as ClinicService,
      walkInRepository as unknown as WalkInRepository,
      websocketManager as unknown as WebSocketManager,
      waitTimeService as unknown as WaitTimeService,
      clinicAvailabilityPublisher,
      30,
      appointmentConfirmationNotifier,
    );
  });

  it('rejects when clinicId is missing', async () => {
    const user = createTestUser();

    await expect(
      service.createAppointment(
        { startTime: futureISO() } as unknown as CreateAppointmentDTO,
        user,
      ),
    ).rejects.toThrow(ValidationError);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects when startTime is missing', async () => {
    const user = createTestUser();

    await expect(
      service.createAppointment({ clinicId: 'clinic-1' } as unknown as CreateAppointmentDTO, user),
    ).rejects.toThrow(ValidationError);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects when clinic is not recognized', async () => {
    const user = createTestUser();
    clinicService.ensureClinicExists.mockRejectedValueOnce(new ValidationError('bad clinic'));

    await expect(
      service.createAppointment(
        { clinicId: 'unknown-clinic', startTime: futureISO() } as CreateAppointmentDTO,
        user,
      ),
    ).rejects.toThrow('bad clinic');
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('defaults createdBy to the authenticated user and normalizes the payload', async () => {
    const user = createTestUser({ id: 'patient-123', name: 'Patient Tester' });
    const payload: CreateAppointmentDTO = {
      clinicId: 'clinic-9',
      startTime: futureISO(),
      providerId: 'provider-42',
      durationMinutes: undefined,
      notes: undefined,
    };

    repository.create.mockResolvedValue(
      createTestAppointment({
        clinicId: payload.clinicId,
        createdBy: user.id,
        patientId: user.id,
        startTime: new Date(payload.startTime),
        durationMinutes: 30,
        providerId: payload.providerId,
        providerName: null,
        patientName: user.name,
        reasonCode: null,
        notes: null,
        contactInfo: null,
      }),
    );

    const appointment = await service.createAppointment(payload, user);
    expect(repository.create).toHaveBeenCalledWith({
      clinicId: payload.clinicId,
      createdBy: user.id,
      patientId: user.id,
      startTime: expect.any(String),
      durationMinutes: 30,
      providerId: payload.providerId,
      providerName: null,
      patientName: user.name,
      reasonCode: null,
      notes: null,
      contactInfo: null,
    });
    expect(appointment.createdBy).toBe(user.id);
    expect(appointment.patientId).toBe(user.id);
    expect(appointment.durationMinutes).toBe(30);
    expect(appointment.patientName).toBe(user.name);
    expect(clinicService.ensureClinicExists).toHaveBeenCalledWith(payload.clinicId);
    expect(clinicService.getClinic).toHaveBeenCalledWith(payload.clinicId);
    expect(repository.hasActiveAppointment).toHaveBeenCalledWith(payload.clinicId, expect.any(Date));
    expect(clinicAvailabilityPublisher.notifyClinicAvailabilityChanged).toHaveBeenCalledWith(payload.clinicId);
  });

  it('uses provided patientId when supplied', async () => {
    const user = createTestUser({ id: 'staff-1' });
    const payload: CreateAppointmentDTO = {
      clinicId: 'clinic-3',
      startTime: futureISO(),
      patientId: 'patient-777',
      notes: 'Test payload',
    };

    repository.create.mockResolvedValue(
      createTestAppointment({
        clinicId: payload.clinicId,
        createdBy: user.id,
        patientId: payload.patientId,
        startTime: new Date(payload.startTime),
        notes: payload.notes,
        patientName: undefined,
      }),
    );

    const appointment = await service.createAppointment(payload, user);

    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        clinicId: payload.clinicId,
        createdBy: user.id,
        patientId: payload.patientId,
        notes: payload.notes,
      }),
    );
    expect(appointment.createdBy).toBe(user.id);
    expect(appointment.patientId).toBe(payload.patientId);
  });

  it('rejects when another appointment already occupies the slot', async () => {
    const user = createTestUser();
    const payload: CreateAppointmentDTO = {
      clinicId: 'clinic-occupied',
      startTime: futureISO(),
    };

    repository.hasActiveAppointment.mockResolvedValueOnce(true);

    await expect(service.createAppointment(payload, user)).rejects.toThrow('Selected time slot is no longer available.');
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects when startTime exceeds the booking horizon', async () => {
    const user = createTestUser();
    const farFutureISO = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString();
    const payload: CreateAppointmentDTO = {
      clinicId: 'clinic-1',
      startTime: farFutureISO,
    };

    await expect(service.createAppointment(payload, user)).rejects.toThrow('Start time cannot be more than 30 days in advance.');
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('sends confirmation emails to the contact email when provided', async () => {
    const user = createTestUser({ email: 'staff@walkinwatch.test', name: 'Clinic Staff' });
    const contactEmail = 'patient.contact@example.com';
    const payload: CreateAppointmentDTO = {
      clinicId: 'clinic-10',
      startTime: futureISO(),
      contactInfo: contactEmail,
    };

    repository.create.mockResolvedValue(
      createTestAppointment({
        clinicId: payload.clinicId,
        createdBy: user.id,
        patientId: user.id,
        startTime: new Date(payload.startTime),
        contactInfo: contactEmail,
      }),
    );

    await service.createAppointment(payload, user);
    await new Promise(resolve => setImmediate(resolve));

    expect(appointmentConfirmationNotifier.sendAppointmentConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientEmail: contactEmail,
        recipientName: user.name,
      }),
    );
  });

  it('falls back to the authenticated user email when contact email is missing', async () => {
    const user = createTestUser({ email: 'member@example.com', name: 'Member User' });
    const payload: CreateAppointmentDTO = {
      clinicId: 'clinic-11',
      startTime: futureISO(),
      contactInfo: '555-444-3333',
    };

    repository.create.mockResolvedValue(
      createTestAppointment({
        clinicId: payload.clinicId,
        createdBy: user.id,
        patientId: user.id,
        startTime: new Date(payload.startTime),
      }),
    );

    await service.createAppointment(payload, user);
    await new Promise(resolve => setImmediate(resolve));

    expect(appointmentConfirmationNotifier.sendAppointmentConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientEmail: user.email,
      }),
    );
  });

  it('skips confirmation when no email is available', async () => {
    const user = createTestUser({ email: '' });
    const payload: CreateAppointmentDTO = {
      clinicId: 'clinic-12',
      startTime: futureISO(),
      contactInfo: 'N/A',
    };

    repository.create.mockResolvedValue(
      createTestAppointment({
        clinicId: payload.clinicId,
        createdBy: user.id,
        patientId: user.id,
        startTime: new Date(payload.startTime),
      }),
    );

    await service.createAppointment(payload, user);
    await new Promise(resolve => setImmediate(resolve));

    expect(appointmentConfirmationNotifier.sendAppointmentConfirmation).not.toHaveBeenCalled();
  });

  describe('getClinicAppointments', () => {
    it('returns all clinic appointments for users with manage roles (case insensitive)', async () => {
      const staffUser = createTestUser({ id: 'staff-222', roles: ['staff'] });
      const appointments = [createTestAppointment({ id: 'appt-all' })];
      repository.findByClinicId.mockResolvedValue(appointments);

      const result = await service.getClinicAppointments('clinic-25', staffUser);

      expect(clinicService.ensureClinicExists).toHaveBeenCalledWith('clinic-25');
      expect(repository.findByClinicId).toHaveBeenCalledWith('clinic-25');
      expect(repository.findByClinicIdForUser).not.toHaveBeenCalled();
      expect(result).toEqual(appointments);
    });

    it('scopes appointments to the authenticated user when they lack manage roles', async () => {
      const patient = createTestUser({ id: 'patient-999', roles: ['PATIENT'] });
      const scopedAppointments = [createTestAppointment({ id: 'appt-owned', patientId: patient.id })];
      repository.findByClinicIdForUser.mockResolvedValue(scopedAppointments);

      const result = await service.getClinicAppointments('clinic-5', patient);

      expect(clinicService.ensureClinicExists).toHaveBeenCalledWith('clinic-5');
      expect(repository.findByClinicIdForUser).toHaveBeenCalledWith('clinic-5', patient.id);
      expect(repository.findByClinicId).not.toHaveBeenCalled();
      expect(result).toEqual(scopedAppointments);
    });
  });

  it('returns all appointments for the authenticated user when clinicId is "all"', async () => {
    const patient = createTestUser({ id: 'patient-all', roles: ['PATIENT'] });
    const userAppointments = [
      createTestAppointment({ id: 'appt-1', clinicId: 'clinic-a', patientId: patient.id }),
      createTestAppointment({ id: 'appt-2', clinicId: 'clinic-b', patientId: patient.id }),
    ];
    repository.findByUserId.mockResolvedValue(userAppointments);

    const result = await service.getClinicAppointments('all', patient);

    expect(repository.findByUserId).toHaveBeenCalledWith(patient.id);
    expect(repository.findByClinicId).not.toHaveBeenCalled();
    expect(repository.findByClinicIdForUser).not.toHaveBeenCalled();
    expect(result).toEqual(userAppointments);
  });

  it('returns all appointments sorted when staff requests all clinics', async () => {
    const staffUser = createTestUser({ id: 'staff-all', roles: ['ADMIN'] });
    const appointments = [createTestAppointment({ id: 'appt-staff' })];
    repository.findAll.mockResolvedValue(appointments);

    const result = await service.getClinicAppointments('all', staffUser);

    expect(repository.findAll).toHaveBeenCalled();
    expect(result).toEqual(appointments);
  });
});
