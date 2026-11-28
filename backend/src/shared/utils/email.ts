import nodemailer, { type Transporter } from "nodemailer";
import { getEnv } from "../../config/env";
import { logger } from "../../config/logger";

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  const env = getEnv();
  if (!env.EMAIL_HOST) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.EMAIL_HOST,
      port: env.EMAIL_PORT,
      secure: env.EMAIL_PORT === 465,
      auth: env.EMAIL_USER
        ? {
            user: env.EMAIL_USER,
            pass: env.EMAIL_PASSWORD,
          }
        : undefined,
    });
  }
  return cachedTransporter;
}

export async function sendEmail(input: SendEmailInput): Promise<void> {
  const env = getEnv();
  const transporter = getTransporter();
  if (!transporter) {
    logger.info("SMTP not configured; skipping external email delivery", {
      to: input.to,
      subject: input.subject,
    });
    return;
  }

  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });
}
