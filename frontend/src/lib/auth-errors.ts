import { ApiError } from "@/lib/api";

/** Our own words for what the server says. The server's sentences are English only. */
const TEXT = {
  invalid_credentials: "Auth.errWrongLogin",
  account_locked: "Auth.errLocked",
  mfa_code_invalid: "Auth.errWrongCode",
  mfa_challenge_invalid: "Auth.errTooLate",
  temporary_password_expired: "Auth.errTempExpired",
  no_active_membership: "Auth.errNoShop",
} as const;

export type AuthErrorText = (typeof TEXT)[keyof typeof TEXT] | "Auth.offline" | "Common.sendServer";

/** The name of the text that says why logging in failed. A code we do not know gets the general text. */
export function authErrorText(error: unknown): AuthErrorText {
  if (!(error instanceof ApiError)) return "Auth.offline";
  // "Too many tries" from Nginx comes without a code.
  if (error.status === 429) return "Auth.errLocked";
  return Object.hasOwn(TEXT, error.code) ? TEXT[error.code as keyof typeof TEXT] : "Common.sendServer";
}

/** The same for the password pages, where too many tries is about sending, not about logging in. */
export function passwordErrorText(error: unknown): AuthErrorText | "Auth.errWeak" | "Common.sendTooMany" {
  if (error instanceof ApiError && error.status === 429) return "Common.sendTooMany";
  if (error instanceof ApiError && error.code === "password_rejected") return "Auth.errWeak";
  return authErrorText(error);
}
