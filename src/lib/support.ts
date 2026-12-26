export const SUPPORT_CATEGORIES = [
  { id: "question", label: "I have a question" },
  { id: "bug", label: "Something is broken" },
  { id: "billing", label: "Payment or Pro plan" },
  { id: "account", label: "My account or privacy" },
  { id: "idea", label: "An idea" },
  { id: "safety", label: "A safety concern" },
  { id: "other", label: "Something else" },
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number]["id"];
export type SupportStatus = "chat" | "open" | "answered" | "resolved";
export type SupportRole = "user" | "assistant" | "team";

export interface SupportMessage {
  id: number;
  role: SupportRole;
  body: string;
  created_at: string;
}

export interface SupportThread {
  id: string;
  source: "form" | "assistant";
  category: SupportCategory;
  subject: string;
  summary: string;
  urgent: boolean;
  status: SupportStatus;
  created_at: string;
  updated_at: string;
  messages: SupportMessage[];
}

export const MAX_SUBJECT = 120;
export const MAX_FORM_MESSAGE = 4000;
export const MAX_CHAT_MESSAGE = 1000;

export function resolveCategory(value: unknown): SupportCategory {
  return SUPPORT_CATEGORIES.find((c) => c.id === value)?.id ?? "other";
}

export function categoryLabel(id: string): string {
  return SUPPORT_CATEGORIES.find((c) => c.id === id)?.label ?? "Something else";
}

/** Cuts to a length and removes control characters. Line breaks stay if allowed. */
export function cleanText(value: unknown, max: number, multiline = false): string {
  if (typeof value !== "string") return "";
  const text = multiline
    ? value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
    : value.replace(/[\u0000-\u001f\u007f]+/g, " ");
  return Array.from(text.trim()).slice(0, max).join("");
}
