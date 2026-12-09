/**
 * Transactional email (PRODUCTION-SPEC §4.1/§8): company SMTP via env.
 * When SMTP is not configured the invite flow still works — the admin UI /
 * CLI receives the accept link directly (documented local/staging path);
 * the mailer reports `sent: false` instead of pretending.
 */

import nodemailer from "nodemailer";

export function mailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.MAIL_FROM);
}

export async function sendInviteEmail(to: string, acceptUrl: string): Promise<{ sent: boolean }> {
  if (!mailConfigured()) return { sent: false };
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: "Your Valida Management Console invitation",
    text:
      `You have been invited to the VALIDA, MB Management Console.\n\n` +
      `Set your password and enrol MFA within 72 hours:\n${acceptUrl}\n\n` +
      `If you did not expect this invitation, ignore this email.`,
  });
  return { sent: true };
}
