/** Checks for ages, emails and phone numbers. The database repeats them. */

export const MIN_AGE = 13;
export const MAX_AGE = 120;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^@\s<>",;]+@[^@\s<>",;]+\.[^@\s<>",;]+$/.test(email)
    ? email
    : null;
}

/** "+91 98765-43210" becomes "+919876543210". Null when it can't be a phone number. */
export function normalizePhone(value: string, inIndia: boolean): string | null {
  let phone = value.replace(/[\s().-]/g, "").replace(/^00/, "+");
  // Indian mobile numbers are often written without the country code.
  if (inIndia) phone = phone.replace(/^0?([6-9]\d{9})$/, "+91$1");
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
}

/** The age given on a day, plus the full years since then. */
export function ageToday(age: number, givenOn: string, now = new Date()): number {
  const [year, month, day] = givenOn.split("-").map(Number);
  const beforeAnniversary =
    now.getUTCMonth() + 1 < month || (now.getUTCMonth() + 1 === month && now.getUTCDate() < day);
  return age + Math.max(0, now.getUTCFullYear() - year - (beforeAnniversary ? 1 : 0));
}
