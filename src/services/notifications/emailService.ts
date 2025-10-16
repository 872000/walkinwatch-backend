import type { AppointmentDTO, ClinicDTO } from '@walkinwatch/common/types';
import nodemailer, { type Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';

import { logError, logInfo, logWarn } from '@/utils/logger';

type EmailConfig = {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromAddress: string;
  fromName: string;
};

export interface AppointmentConfirmationPayload {
  appointment: AppointmentDTO;
  clinic?: ClinicDTO | null;
  recipientEmail: string;
  recipientName?: string | null;
  timezone: string;
}

type DateParts = {
  dateText: string;
  timeText: string;
};

export class EmailService {
  private transporter: Transporter<SMTPTransport.SentMessageInfo> | null = null;
  private readonly enabled: boolean;
  private readonly loggerContext = { service: 'EmailService' };

  constructor(private readonly config: EmailConfig) {
    this.enabled = this.computeIsEnabled(config);

    if (!this.enabled) {
      logWarn('Email service disabled; booking confirmations will not be sent.', this.loggerContext);
      return;
    }

    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.username,
        pass: config.password,
      },
    });
  }

  public async sendAppointmentConfirmation(payload: AppointmentConfirmationPayload): Promise<void> {
    if (!this.enabled || !this.transporter) {
      return;
    }

    const { recipientEmail } = payload;
    if (!recipientEmail) {
      logWarn('Skipping appointment confirmation email; no recipient email provided.', {
        ...this.loggerContext,
        appointmentId: payload.appointment.id,
      });
      return;
    }

    const dateParts = this.formatDateParts(payload);
    const subject = `Appointment confirmed for ${dateParts.dateText}`;
    const htmlBody = this.createHtmlBody(payload, dateParts);
    const textBody = this.createTextBody(payload, dateParts);

    try {
      await this.transporter.sendMail({
        from: {
          name: this.config.fromName,
          address: this.config.fromAddress,
        },
        to: recipientEmail,
        subject,
        text: textBody,
        html: htmlBody,
      });

      logInfo('Sent appointment confirmation email', {
        ...this.loggerContext,
        appointmentId: payload.appointment.id,
        clinicId: payload.appointment.clinicId,
        to: recipientEmail,
      });
    } catch (error) {
      const castError = error instanceof Error ? error : new Error(String(error));
      logError(castError, {
        ...this.loggerContext,
        message: 'Failed to send appointment confirmation email',
        appointmentId: payload.appointment.id,
        clinicId: payload.appointment.clinicId,
        to: recipientEmail,
      });
    }
  }

  private computeIsEnabled(config: EmailConfig): boolean {
    return Boolean(
      config.enabled
      && config.host
      && config.port
      && config.username
      && config.password
      && config.fromAddress,
    );
  }

  private formatDateParts(payload: AppointmentConfirmationPayload): DateParts {
    const startTime = payload.appointment.startTime instanceof Date
      ? payload.appointment.startTime
      : new Date(payload.appointment.startTime);

    const dateFormatter = new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: payload.timezone,
    });

    const timeFormatter = new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
      timeZone: payload.timezone,
    });

    return {
      dateText: dateFormatter.format(startTime),
      timeText: timeFormatter.format(startTime),
    };
  }

  private createHtmlBody(payload: AppointmentConfirmationPayload, dateParts: DateParts): string {
    const { clinic } = payload;
    const address = this.formatAddress(clinic);
    const duration = payload.appointment.durationMinutes ?? 30;
    const greeting = payload.recipientName ? `Hi ${payload.recipientName},` : 'Hello,';

    return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; color: #0f172a;">
        <p>${greeting}</p>
        <p>Your appointment is confirmed.</p>
        <div style="border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 24px 0;">
          <h2 style="margin-top: 0; margin-bottom: 12px; font-size: 18px; color: #0f172a;">Appointment Details</h2>
          <p style="margin: 4px 0;"><strong>Clinic:</strong> ${clinic?.name ?? 'Clinic'}</p>
          <p style="margin: 4px 0;"><strong>Date:</strong> ${dateParts.dateText}</p>
          <p style="margin: 4px 0;"><strong>Time:</strong> ${dateParts.timeText}</p>
          <p style="margin: 4px 0;"><strong>Duration:</strong> ${duration} minutes</p>
          ${address ? `<p style="margin: 4px 0;"><strong>Location:</strong> ${address}</p>` : ''}
          ${clinic?.phoneNumber ? `<p style="margin: 4px 0;"><strong>Clinic Phone:</strong> ${clinic.phoneNumber}</p>` : ''}
        </div>
        <p>Please arrive a few minutes early and bring any required identification or documentation.</p>
        <p>If you need to reschedule or cancel, open the Walk-In Watch app and navigate to “My Appointments”.</p>
        <p style="margin-top: 32px;">Thank you,<br />${this.config.fromName}</p>
      </div>
    `;
  }

  private createTextBody(payload: AppointmentConfirmationPayload, dateParts: DateParts): string {
    const { clinic } = payload;
    const address = this.formatAddress(clinic);
    const duration = payload.appointment.durationMinutes ?? 30;
    const greeting = payload.recipientName ? `Hi ${payload.recipientName},` : 'Hello,';

    return [
      greeting,
      '',
      'Your appointment is confirmed.',
      '',
      `Clinic: ${clinic?.name ?? 'Clinic'}`,
      `Date: ${dateParts.dateText}`,
      `Time: ${dateParts.timeText}`,
      `Duration: ${duration} minutes`,
      address ? `Location: ${address}` : '',
      clinic?.phoneNumber ? `Clinic Phone: ${clinic.phoneNumber}` : '',
      '',
      'Please arrive a few minutes early and bring any required identification or documentation.',
      'If you need to reschedule or cancel, open the Walk-In Watch app and navigate to “My Appointments”.',
      '',
      `Thank you,\n${this.config.fromName}`,
    ].filter(Boolean).join('\n');
  }

  private formatAddress(clinic?: ClinicDTO | null): string {
    if (!clinic) {
      return '';
    }

    const parts = [
      clinic.addressLine1,
      clinic.addressLine2,
      this.joinWithComma([
        clinic.city,
        clinic.province,
      ]),
      clinic.postalCode,
      clinic.country,
    ].filter(Boolean);

    return parts.join(', ');
  }

  private joinWithComma(values: Array<string | null | undefined>): string {
    return values.filter(Boolean).join(', ');
  }
}
