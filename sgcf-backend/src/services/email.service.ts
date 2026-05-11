import nodemailer from "nodemailer";

import { config } from "../config/env";
import { logger } from "../utils/logger";

export interface EmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>;
}

export const transporter = nodemailer.createTransport({
  host: config.smtp.host.length > 0 ? config.smtp.host : "localhost",
  port: config.smtp.port,
  secure: config.smtp.port === 465,
  auth:
    config.smtp.user.length > 0
      ? {
          user: config.smtp.user,
          pass: config.smtp.pass
        }
      : undefined
});

export async function verifyEmailTransport(): Promise<void> {
  if (config.smtp.host.length === 0) {
    logger.warn("SMTP not configured — emails will be logged only");
    return;
  }
  try {
    await transporter.verify();
    logger.info("SMTP connection verified successfully");
  } catch (err: unknown) {
    logger.warn("SMTP verification failed — emails may not send", { err });
  }
}

export async function sendEmail(options: EmailOptions): Promise<boolean> {
  if (config.smtp.host.length === 0) {
    const preview =
      options.html.length > 200 ? `${options.html.slice(0, 200)}...` : options.html;
    logger.info("EMAIL (dev mode — not sent)", {
      to: options.to,
      subject: options.subject,
      preview
    });
    return true;
  }

  try {
    await transporter.sendMail({
      from: config.smtp.from,
      to: Array.isArray(options.to) ? options.to.join(",") : options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
      attachments: options.attachments
    });
    logger.info("Email sent", { to: options.to, subject: options.subject });
    return true;
  } catch (err: unknown) {
    logger.error("Email send failed", { err, to: options.to, subject: options.subject });
    return false;
  }
}
