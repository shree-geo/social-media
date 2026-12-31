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
  vi.unstubAllGlobals();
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

describe("many requests when the login expires", () => {
  /** A server like ours: a renewal token works once; used twice, it ends the login. Every tab shares its cookies. */
  function server() {
    const state = { access: 0, renewal: 0, used: new Set<number>(), renewals: 0, ended: false };
    const slow = () => new Promise((done) => setTimeout(done, 5));
    vi.stubGlobal("fetch", async (path: string) => {
      const sent = { access: state.access, renewal: state.renewal }; // the cookies as they left the browser
      await slow();
      if (!path.endsWith("/refresh")) return sent.access > 0 && !state.ended ? json(200, { path }) : json(401, { code: "unauthorized" });
      state.renewals += 1;
      if (state.ended || state.used.has(sent.renewal)) {
        state.ended = true;
        return json(401, {});
      }
      state.used.add(sent.renewal);
      state.access += 1;
      state.renewal += 1;
      return json(200, {});
    });
    return state;
  }

  function stubStorage() {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
  }

  /** Another tab: the same code, loaded again. */
  async function newTab() {
    vi.resetModules();
    return (await import("@/lib/api")).api;
  }

  it.each(["with storage", "without storage"])("one tab renews once, %s", async (kind) => {
    if (kind === "with storage") stubStorage();
    const state = server();
    const tab = await newTab();
    await expect(Promise.all(["/a", "/b", "/c", "/d"].map((p) => tab("tenant", "GET", p)))).resolves.toHaveLength(4);
    expect(state).toMatchObject({ renewals: 1, ended: false });
  });

  it.each(["tenant", "platform"] as const)("three tabs renew once together: %s", async (realm) => {
    stubStorage();
    const state = server();
    const tabs = [await newTab(), await newTab(), await newTab()];
    await expect(Promise.all(tabs.flatMap((tab) => [tab(realm, "GET", "/a"), tab(realm, "GET", "/b")]))).resolves.toHaveLength(6);
    expect(state).toMatchObject({ renewals: 1, ended: false });
  });

  it("a tab that was closed halfway does not block the others for ever", async () => {
    stubStorage();
    localStorage.setItem("sc-login-turn-tenant", `closed ${Date.now() + 200}`);
    const state = server();
    const tab = await newTab();
    await expect(tab("tenant", "GET", "/a")).resolves.toEqual({ path: "/a" });
    expect(state).toMatchObject({ renewals: 1, ended: false });
  });

  it("still renews after the clock was set back", async () => {
    stubStorage();
    const later = Date.now() + 3_600_000;
    localStorage.setItem("sc-login-renewed-tenant", String(later));
    localStorage.setItem("sc-login-turn-tenant", `other ${later}`);
    const state = server();
    const tab = await newTab();
    await expect(tab("tenant", "GET", "/a")).resolves.toEqual({ path: "/a" });
    expect(state).toMatchObject({ renewals: 1, ended: false });
  });

  it("renews again when the next login token expires", async () => {
    stubStorage();
    const state = server();
    const tab = await newTab();
    await tab("tenant", "GET", "/a");
    await new Promise((done) => setTimeout(done, 5));
    state.access = 0;
    await expect(tab("tenant", "GET", "/a")).resolves.toEqual({ path: "/a" });
    expect(state).toMatchObject({ renewals: 2, ended: false });
  });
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
