import nodemailer from "nodemailer";

import { getEnv } from "@/config/env";
import { logger } from "@/lib/logger";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export async function sendEmail(message: EmailMessage) {
  const env = getEnv();
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
  });

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
  logger.info({ subject: message.subject }, "email sent");
}

export function renderEmail(title: string, body: string, action?: { href: string; label: string }) {
  const actionHtml = action
    ? `<p><a href="${action.href}" style="display:inline-block;background:#0f766e;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">${action.label}</a></p>`
    : "";
  return {
    text: `${title}\n\n${body}${action ? `\n${action.href}` : ""}`,
    html: `<div dir="rtl" style="font-family:Tahoma,sans-serif;line-height:1.8;color:#1c1917"><h2>${title}</h2><p>${body}</p>${actionHtml}</div>`,
  };
}
