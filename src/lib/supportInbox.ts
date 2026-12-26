import { sendMail } from "@/lib/mailer";
import { createAdminClient } from "@/lib/supabase/admin";
import { categoryLabel } from "@/lib/support";

async function findOwnerInbox(): Promise<string | null> {
  const fixed = process.env.SUPPORT_INBOX?.trim() || process.env.SUPER_ADMIN_EMAIL?.trim();
  if (fixed) return fixed;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("users")
    .select("email")
    .eq("role", "SUPER_ADMIN")
    .limit(1)
    .maybeSingle();
  return data?.email ?? null;
}

/** Tells the owner about a new report. The Admin Console always has it as well. */
export async function emailReportToOwner(report: {
  appTitle: string;
  origin: string;
  from: { name: string; email: string; plan: string };
  category: string;
  subject: string;
  body: string;
  urgent: boolean;
  byAssistant: boolean;
}): Promise<boolean> {
  const to = await findOwnerInbox();
  if (!to) return false;
  return sendMail({
    to,
    fromName: `${report.appTitle} Support`,
    replyTo: report.from.email,
    subject: `${report.urgent ? "Urgent: " : ""}${report.subject}`,
    text: `${report.byAssistant ? "The support assistant wrote this report after a chat." : "A new message from the support form."}

Topic: ${categoryLabel(report.category)}
From: ${report.from.name || "No name"} (${report.from.email}), ${report.from.plan} plan

${report.body}`,
    button: { label: "Open the inbox", url: `${report.origin}/admin#support` },
  });
}
