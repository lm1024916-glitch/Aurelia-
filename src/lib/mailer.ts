import nodemailer from "nodemailer";

/** Any mailbox that supports SMTP works, including Gmail with an app password. */
function readMailEnv() {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!user || !pass) return null;
  const port = Number(process.env.SMTP_PORT?.trim() || 465);
  return {
    host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port,
    secure: port === 465,
    user,
    pass,
    from: process.env.EMAIL_FROM?.trim() || user,
  };
}

export function isMailConfigured(): boolean {
  return readMailEnv() !== null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface MailInput {
  to: string;
  subject: string;
  /** Plain text. Blank lines separate paragraphs. */
  text: string;
  button?: { label: string; url: string };
  replyTo?: string;
  fromName: string;
}

/** Resolves to false, and logs why, when the message was not handed over. */
export async function sendMail(input: MailInput): Promise<boolean> {
  const env = readMailEnv();
  if (!env) return false;
  const paragraphs = input.text
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 16px;white-space:pre-line">${escapeHtml(p)}</p>`
    )
    .join("");
  const button = input.button
    ? `<p style="margin:24px 0"><a href="${escapeHtml(input.button.url)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#7a2e4d;color:#ffffff;font-weight:700;text-decoration:none">${escapeHtml(input.button.label)}</a></p>`
    : "";
  try {
    const transport = nodemailer.createTransport({
      host: env.host,
      port: env.port,
      secure: env.secure,
      requireTLS: !env.secure,
      auth: { user: env.user, pass: env.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transport.sendMail({
      from: { name: input.fromName, address: env.from },
      to: { name: "", address: input.to },
      replyTo: input.replyTo,
      subject: input.subject.replace(/\s+/g, " ").slice(0, 180),
      text: input.button
        ? `${input.text}\n\n${input.button.label}: ${input.button.url}`
        : input.text,
      html: `<div style="max-width:560px;margin:0 auto;padding:24px;font:16px/1.6 Arial,sans-serif;color:#2b2130">${paragraphs}${button}</div>`,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    return true;
  } catch (err) {
    console.error(
      "Email could not be sent:",
      err instanceof Error ? err.message : "unknown error"
    );
    return false;
  }
}
