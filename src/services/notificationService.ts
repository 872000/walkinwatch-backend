// import twilio from "twilio";

// export class NotificationService {
//   private client;

//   constructor() {
//     this.client = twilio(process.env.TWILIO_SID, process.env.TWILIO_TOKEN);
//   }

//   async sendSMS(to: string, message: string) {
//     if (!to) return;

//     await this.client.messages.create({
//       from: process.env.TWILIO_SMS_NUMBER,
//       to,
//       body: message,
//     });
//   }

//   async sendWhatsApp(to: string, message: string) {
//     if (!to) return;

//     await this.client.messages.create({
//       from: "whatsapp:" + process.env.TWILIO_WHATSAPP_NUMBER,
//       to: "whatsapp:" + to,
//       body: message,
//     });
//   }
// }


//Version #2:

import twilio from "twilio";

export class NotificationService {
  private client: ReturnType<typeof twilio>;

  constructor() {
    const sid = process.env.TWILIO_SID;
    const token = process.env.TWILIO_TOKEN;

    if (!sid || !token) {
      console.warn("[Twilio] Missing SID or TOKEN — SMS/WhatsApp disabled.");
      this.client = null as any;
      return;
    }

    this.client = twilio(sid, token);
  }

  async sendSMS(to: string, message: string) {
    if (!this.client) {
      console.warn("[Twilio] SMS skipped — Twilio not configured");
      return;
    }
    if (!to) return;

    try {
      await this.client.messages.create({
        from: process.env.TWILIO_SMS_NUMBER!,
        to,
        body: message,
      });
    } catch (err) {
      console.error("[Twilio SMS Error]", err);
    }
  }

  async sendWhatsApp(to: string, message: string) {
    if (!this.client) {
      console.warn("[Twilio] WhatsApp skipped — Twilio not configured");
      return;
    }
    if (!to) return;

    try {
      await this.client.messages.create({
        from: "whatsapp:" + process.env.TWILIO_WHATSAPP_NUMBER!,
        to: "whatsapp:" + to,
        body: message,
      });
    } catch (err) {
      console.error("[Twilio WhatsApp Error]", err);
    }
  }
}
