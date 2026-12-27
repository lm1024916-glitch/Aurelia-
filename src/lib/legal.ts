/** Stored with each account when it accepts. Change it when the documents change. */
export const TERMS_VERSION = "2026-12-27.2";
export const LEGAL_LAST_UPDATED = "December 27, 2026";
export const MIN_PASSWORD_LENGTH = 10;

export interface LegalOperator {
  name: string | null;
  address: string | null;
  governingLaw: string | null;
}

/** Who runs the app. The owner sets these on the server; they are never guessed. */
export function getLegalOperator(): LegalOperator {
  return {
    name: process.env.LEGAL_OPERATOR_NAME?.trim() || null,
    address: process.env.LEGAL_OPERATOR_ADDRESS?.trim() || null,
    governingLaw: process.env.LEGAL_GOVERNING_LAW?.trim() || null,
  };
}
