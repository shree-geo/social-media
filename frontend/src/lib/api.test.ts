import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, api } from "@/lib/api";

type Call = { method: string; path: string; headers: Record<string, string>; body: unknown };

const calls: Call[] = [];
let answers: Record<string, Response[]> = {};

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const paths = () => calls.map((c) => `${c.method} ${c.path}`);

/** Each address gives its queued answers in order. An address with none left fails the test. */
beforeEach(() => {
  calls.length = 0;
  answers = {};
  vi.stubGlobal("document", { cookie: "sc_csrf=token-1" });
  vi.stubGlobal("fetch", async (path: string, init: RequestInit = {}) => {
    const { method = "GET", headers, body } = init;
    calls.push({ method, path, headers: { ...(headers as Record<string, string>) }, body });
    const answer = answers[path]?.shift();
    if (!answer) throw new Error(`no answer for ${method} ${path}`);
    return answer;
  });
});

describe("CSRF token", () => {
  it("sends the cookie's token with a change", async () => {
    answers = { "/api/v1/auth/login": [json(200, { must_change_password: false })] };
    await api("tenant", "POST", "/api/v1/auth/login", { email: "a@b.co", password: "x" });
    expect(calls[0].headers["X-CSRF-Token"]).toBe("token-1");
    expect(calls[0].body).toBe('{"email":"a@b.co","password":"x"}');
  });

  it("asks for a token first when there is no cookie", async () => {
    vi.stubGlobal("document", { cookie: "" });
    answers = { "/api/v1/auth/csrf": [json(200, { csrf_token: "fresh" })], "/api/v1/auth/logout": [new Response(null, { status: 204 })] };
    await api("tenant", "POST", "/api/v1/auth/logout");
    expect(calls[1].headers["X-CSRF-Token"]).toBe("fresh");
  });
});

describe("ended session", () => {
  it.each([
    ["tenant", "/api/v1/auth/me", "/api/v1/auth/refresh"],
    ["platform", "/api/v1/platform/auth/me", "/api/v1/platform/auth/refresh"],
  ] as const)("%s: refreshes once, then repeats the request", async (realm, path, refresh) => {
    answers = { [path]: [json(401, { code: "unauthorized" }), json(200, { full_name: "Sita" })], [refresh]: [json(200, {})] };
    await expect(api(realm, "GET", path)).resolves.toEqual({ full_name: "Sita" });
    expect(paths()).toEqual([`GET ${path}`, `POST ${refresh}`, `GET ${path}`]);
  });

  it("reports 401 when the refresh fails too", async () => {
    answers = { "/api/v1/auth/me": [json(401, { code: "unauthorized" })], "/api/v1/auth/refresh": [json(401, {})] };
    await expect(api("tenant", "GET", "/api/v1/auth/me")).rejects.toMatchObject({ status: 401, code: "unauthorized" });
    expect(calls).toHaveLength(2);
  });

  // A second try would count twice towards the account lock.
  it.each(["/api/v1/auth/login", "/api/v1/auth/login/mfa", "/api/v1/auth/change-password", "/api/v1/auth/set-password", "/api/v1/auth/reset-password", "/api/v1/auth/verify-email", "/api/v1/platform/auth/login", "/api/v1/platform/auth/login/mfa"])(
    "never repeats a wrong password or code: %s",
    async (path) => {
      answers = { [path]: [json(401, { code: "invalid_credentials" })] };
      await expect(api("tenant", "POST", path, {})).rejects.toBeInstanceOf(ApiError);
      expect(paths()).toEqual([`POST ${path}`]);
    },
  );
});

describe("errors", () => {
  it("keeps the backend's status, code and sentence", async () => {
    answers = { "/api/v1/auth/login": [json(423, { code: "account_locked", title: "Locked", detail: "Too many failed attempts." })] };
    await expect(api("tenant", "POST", "/api/v1/auth/login", {})).rejects.toMatchObject({
      status: 423,
      code: "account_locked",
      message: "Too many failed attempts.",
    });
  });

  it("copes with Nginx's own page for too many tries, which is not JSON", async () => {
    answers = { "/api/v1/auth/login": [new Response("<html>429 Too Many Requests</html>", { status: 429 })] };
    await expect(api("tenant", "POST", "/api/v1/auth/login", {})).rejects.toMatchObject({ status: 429, code: "error" });
  });
});
