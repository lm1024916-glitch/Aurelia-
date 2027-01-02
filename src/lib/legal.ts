/** Stored with each account when it accepts. Change it when the documents change. */
export const TERMS_VERSION = "2026-12-28.1";
export const LEGAL_LAST_UPDATED = "January 2, 2027";
/** The day of the yearly check for dark patterns. Change it only after a new check. */
export const DARK_PATTERN_CHECK = "January 2, 2027";
export const MIN_PASSWORD_LENGTH = 10;

export interface LegalOperator {
  name: string | null;
  address: string | null;
  phone: string | null;
  /** The grievance officer that India's e-commerce rules ask for. */
  complaintsPerson: string | null;
  governingLaw: string | null;
}

/** Who runs the app. The owner sets these on the server; they are never guessed. */
export function getLegalOperator(): LegalOperator {
  return {
    name: process.env.LEGAL_OPERATOR_NAME?.trim() || null,
    address: process.env.LEGAL_OPERATOR_ADDRESS?.trim() || null,
    phone: process.env.LEGAL_OPERATOR_PHONE?.trim() || null,
    complaintsPerson: process.env.LEGAL_GRIEVANCE_OFFICER?.trim() || null,
    governingLaw: process.env.LEGAL_GOVERNING_LAW?.trim() || null,
  };
}
