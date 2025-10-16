import type { Transporter } from 'nodemailer';
import nodemailer from 'nodemailer';

import { createTestAppointment, createTestClinic } from '../../../test/helpers';
import { EmailService, type AppointmentConfirmationPayload } from '../emailService';

jest.mock('nodemailer', () => {
  const sendMail = jest.fn();
  return {
    __esModule: true,
    default: {
      createTransport: jest.fn().mockReturnValue({
        sendMail,
      }),
    },
    createTransport: jest.fn().mockReturnValue({
      sendMail,
    }),
  };
});

type MockTransporter = Transporter & { sendMail: jest.Mock };

const castTransporter = (): MockTransporter | undefined =>
  (nodemailer.createTransport as jest.Mock).mock.results[0]?.value as MockTransporter | undefined;

const baseConfig = {
  enabled: true,
  host: 'smtp.test',
  port: 587,
  secure: false,
  username: 'user',
  password: 'pass',
  fromAddress: 'no-reply@walkinwatch.test',
  fromName: 'Walk-In Watch',
};

const flushAsync = () => new Promise(resolve => setImmediate(resolve));

describe('EmailService', () => {
  beforeEach(() => {
    (nodemailer.createTransport as jest.Mock).mockClear();
    const transporter = castTransporter();
    transporter?.sendMail.mockClear();
  });

  it('does not create a transporter when disabled', () => {
    // Ensure computeIsEnabled returns false by omitting host/credentials
    const service = new EmailService({
      ...baseConfig,
      enabled: false,
      host: '',
      username: '',
      password: '',
    });

    expect(service).toBeDefined();
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  it('sends appointment confirmation email when enabled', async () => {
    const service = new EmailService(baseConfig);
    const transporter = castTransporter();
    const appointment = createTestAppointment();
    const clinic = createTestClinic();

    await service.sendAppointmentConfirmation({
      appointment,
      clinic,
      recipientEmail: 'patient@example.com',
      recipientName: 'Patient',
      timezone: clinic.timezone,
    });

    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      auth: {
        pass: baseConfig.password,
        user: baseConfig.username,
      },
      host: baseConfig.host,
      port: baseConfig.port,
      secure: baseConfig.secure,
    });
    expect(transporter?.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'patient@example.com',
        from: expect.objectContaining({
          address: baseConfig.fromAddress,
          name: baseConfig.fromName,
        }),
        subject: expect.stringContaining('Appointment confirmed'),
      }),
    );
  });

  it('swallows send errors without throwing', async () => {
    const service = new EmailService(baseConfig);
    const transporter = castTransporter();
    transporter?.sendMail.mockRejectedValueOnce(new Error('smtp down'));

    const payload: AppointmentConfirmationPayload = {
      appointment: createTestAppointment(),
      clinic: createTestClinic(),
      recipientEmail: 'patient@example.com',
      recipientName: 'Patient',
      timezone: 'America/Toronto',
    };

    await expect(service.sendAppointmentConfirmation(payload)).resolves.toBeUndefined();
    await flushAsync();
  });
});
