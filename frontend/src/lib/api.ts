/**
 * Browser API client. Same-origin requests with HttpOnly session cookies; the
 * double-submit CSRF token is read from the `sc_csrf` cookie and sent as a header.
 * On 401 it renews the login once, for all requests and tabs together, then reports the session as expired.
 */

export type Realm = "tenant" | "platform";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

const REFRESH_PATH: Record<Realm, string> = {
  tenant: "/api/v1/auth/refresh",
  platform: "/api/v1/platform/auth/refresh",
};

function readCookie(name: string): string | null {
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

async function csrfToken(): Promise<string> {
  const existing = readCookie("sc_csrf");
  if (existing) return existing;
  const response = await fetch("/api/v1/auth/csrf", { credentials: "same-origin" });
  const body = (await response.json()) as { csrf_token: string };
  return body.csrf_token;
}

async function send(
  method: string,
  path: string,
  body: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json", ...extraHeaders };
  const isForm = body instanceof FormData; // file uploads: the browser sets the multipart boundary
  if (method !== "GET") {
    headers["X-CSRF-Token"] = await csrfToken();
    if (!isForm) headers["Content-Type"] = "application/json";
  }
  return fetch(path, {
    method,
    headers,
    credentials: "same-origin",
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
}

/** Small notes that all tabs of this browser share. Without storage each tab only knows its own. */
const ownNotes = new Map<string, string>();
const notes = {
  read(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return ownNotes.get(key) ?? null;
    }
  },
  write(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      ownNotes.set(key, value);
    }
  },
};

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** Long enough for two tabs that write at the same moment to see each other's note. */
const SETTLE = 50;
/** A tab that was closed halfway gives up its turn after this. */
const TURN = 20_000;

/**
 * Renew the login for a request sent at `sentAt`. The server takes each renewal token once and ends the
 * whole login if it sees one twice, so tabs take turns, and whoever comes later uses the new login.
 * Not `navigator.locks`: some browsers refuse it when site data is limited.
 */
async function renewInTurn(realm: Realm, sentAt: number): Promise<boolean> {
  const renewed = `sc-login-renewed-${realm}`;
  const turn = `sc-login-turn-${realm}`;
  const mine = Math.random().toString(36).slice(2);
  for (;;) {
    const now = Date.now(); // a note from the future means the clock was set back: it does not count
    const at = Number(notes.read(renewed));
    if (at >= sentAt && at <= now) return true;
    const until = Number(notes.read(turn)?.split(" ")[1] ?? 0);
    if (until < now || until > now + TURN) {
      notes.write(turn, `${mine} ${Date.now() + TURN}`);
      await pause(SETTLE);
      if (notes.read(turn)?.startsWith(`${mine} `)) break;
    }
    await pause(SETTLE);
  }
  try {
    const { ok } = await send("POST", REFRESH_PATH[realm], undefined);
    if (ok) notes.write(renewed, String(Date.now()));
    return ok;
  } finally {
    notes.write(turn, "");
  }
}

const renewing: Partial<Record<Realm, Promise<boolean>>> = {};

/** Requests of this tab that expire together share one renewal. */
function renewLogin(realm: Realm, sentAt: number): Promise<boolean> {
  return (renewing[realm] ??= renewInTurn(realm, sentAt).finally(() => delete renewing[realm]));
}

async function parse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      String(data.code ?? "error"),
      String(data.detail ?? data.title ?? "Something went wrong"),
      data,
    );
  }
  return data as T;
}

export async function api<T>(
  realm: Realm,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  const sentAt = Date.now();
  let response = await send(method, path, body, headers);
  // Wrong codes and passwords on these come back as 401; retrying them after a refresh would count twice.
  const isAuthCall = ["/auth/login", "/auth/refresh", "/mfa/", "-password", "/verify-email"].some((part) => path.includes(part));
  if (response.status === 401 && !isAuthCall) {
    if (await renewLogin(realm, sentAt)) response = await send(method, path, body, headers);
  }
  return parse<T>(response);
}

export type Me = {
  user_id: string;
  email: string;
  full_name: string;
  must_change_password: boolean;
  email_verified: boolean;
  tenant_id: string;
  business_name: string;
  roles: string[];
  permissions: string[];
  subscription: {
    status: string | null;
    access: "full" | "read_only" | "blocked";
    expiry_date: string | null;
    days_remaining: number | null;
  };
  memberships: { tenant_id: string; business_name: string }[];
  /** Business rule: orders from a chat must be converted from a lead. */
  orders_need_lead: boolean;
  mfa_enabled: boolean;
};

export type PlatformMe = {
  user_id: string;
  email: string;
  full_name: string;
  role: string;
  must_change_password: boolean;
  mfa_enabled: boolean;
  /** Our team must turn on two-step login before using the console. */
  mfa_required: boolean;
};

export type SessionResponse = {
  must_change_password: boolean;
  tenant_id?: string | null;
  mfa_required?: boolean;
  mfa_challenge?: string | null;
};

export type MfaStatus = { enabled: boolean; enrolling: boolean; recovery_codes_left: number; required: boolean };
export type MfaSetup = { secret: string; otpauth_uri: string; qr_svg: string };
export type LinkInfo = { valid: boolean; purpose: string | null; email: string | null; full_name: string | null };

export type LoginDetails = {
  login_url: string;
  email: string;
  /** One-time link to choose a password. Null when an existing login was linked to this business. */
  setup_link: string | null;
  expires_at: string | null;
  share_message: string | null;
  email_sent: boolean;
};
