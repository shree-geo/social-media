import { z } from "zod";

import { phonePrefix } from "@/config/site";
import { ApiError } from "@/lib/api";

/**
 * The rules of the website's forms, and what each one gives to its `onSubmit`.
 * A message in a rule is the name of a text in `locales/<language>/site.json`.
 */

/** Longest text we take. The fields stop there too, so nobody meets this as an error. */
export const MAX = { short: 120, email: 254, message: 2000 } as const;

export const CHANNELS = ["WhatsApp", "Messenger", "Instagram"] as const;
export const ASKERS = ["customer", "owner", "staff"] as const;

/** What a code from us looks like. Long, so nobody can guess another person's code. */
export const CODE_EXAMPLE = "MLT-7K4F-9Q2M-X8TD";

/** Nepali mobile (10 digits from 9) or landline (area code and number, with or without the first 0). */
const NEPALI_NUMBER = /^(9\d{9}|0?[1-8]\d{7})$/;

/** "०९८-..." and "+977 98..." become plain digits without the country code. */
function plainNumber(typed: string): string {
  const digits = typed.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966)).replace(/[\s().-]/g, "");
  return digits.replace(/^(\+|00)977/, "").replace(/^977(?=\d{8,10}$)/, "");
}

const optionalText = z.string().trim().max(MAX.short);
/** Stays empty: only a program fills it (`TrapField`). The server decides, so it is sent as it is. */
const trap = z.string();

/** Where we can answer: an email, a Nepali number, or a number from another country with its "+". `null`: none of these. */
function reachable(typed: string): string | null {
  if (typed.includes("@")) return z.email().safeParse(typed).success ? typed : null;
  const number = plainNumber(typed);
  if (NEPALI_NUMBER.test(number)) return phonePrefix + number.replace(/^0/, "");
  return /^\+[1-9]\d{7,14}$/.test(number) ? number : null;
}

export const contactSchema = z.object({
  name: z.string().trim().min(1, "contact_nameError").max(MAX.short),
  phone: z
    .string()
    .transform(plainNumber)
    .pipe(z.string().regex(NEPALI_NUMBER, "contact_phoneError"))
    .transform((n) => phonePrefix + n.replace(/^0/, "")),
  shop: optionalText,
  email: z.string().trim().pipe(z.union([z.literal(""), z.email("contact_emailError")])),
  channels: z.array(z.enum(CHANNELS)),
  message: z.string().trim().min(1, "contact_messageError").max(MAX.message),
  website: trap,
});
export type ContactInput = z.input<typeof contactSchema>;
export type ContactRequest = z.output<typeof contactSchema>;

export const deletionSchema = z.object({
  who: z.enum(ASKERS).nullable(),
  which: z.string().trim().min(1, "del_whichError").max(MAX.short),
  contact: z
    .string()
    .trim()
    .max(MAX.email)
    .transform((typed, ctx) => {
      const found = reachable(typed);
      if (found === null) ctx.addIssue({ code: "custom", message: "del_contactError" });
      return found ?? z.NEVER;
    }),
  shop: optionalText,
  website: trap,
});
export type DeletionInput = z.input<typeof deletionSchema>;
export type DeletionRequest = z.output<typeof deletionSchema>;

export const codeSchema = z.object({ code: z.string().trim().toUpperCase().min(1, "check_codeError").max(MAX.short) });

/**
 * The code in a link from Meta, as we show it; `null` for anything else, so a made-up link cannot put its own
 * words on our page. New codes come without dashes (backend/app/api/v1/meta_callbacks.py), older ones are 16 hex digits.
 */
export function codeFromMeta(code: unknown): string | null {
  if (typeof code !== "string") return null;
  if (/^[0-9a-f]{16}$/.test(code)) return code;
  const ours = /^MLT([2-9A-HJKMNP-Z]{4})([2-9A-HJKMNP-Z]{4})([2-9A-HJKMNP-Z]{4})$/.exec(code);
  return ours && ["MLT", ...ours.slice(1)].join("-");
}

/** `unknown`: we have no request with that code. */
export type DeletionStatus = "received" | "working" | "done" | "refused" | "unknown";

/** The text in `Common` that says why sending failed. What the person wrote stays in the form. */
export function sendErrorText(error: unknown): "sendOffline" | "sendTooMany" | "sendCheck" | "sendServer" {
  if (error instanceof ApiError) return error.status === 429 ? "sendTooMany" : error.status === 422 ? "sendCheck" : "sendServer";
  // The browser's own error when a request cannot leave the phone.
  return error instanceof TypeError ? "sendOffline" : "sendServer";
}
