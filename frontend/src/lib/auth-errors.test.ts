import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api";
import { authErrorText, passwordErrorText } from "@/lib/auth-errors";

import en from "../../locales/en/auth.json";
import ne from "../../locales/ne/auth.json";

describe("authErrorText", () => {
  it.each([
    [401, "invalid_credentials", "Auth.errWrongLogin"],
    [423, "account_locked", "Auth.errLocked"],
    [401, "mfa_code_invalid", "Auth.errWrongCode"],
    [401, "mfa_challenge_invalid", "Auth.errTooLate"],
    [401, "temporary_password_expired", "Auth.errTempExpired"],
    [403, "no_active_membership", "Auth.errNoShop"],
    [429, "error", "Auth.errLocked"],
    [500, "error", "Common.sendServer"],
    [400, "toString", "Common.sendServer"],
  ])("%i %s gives %s", (status, code, text) => {
    expect(authErrorText(new ApiError(status, code, "The server's own English"))).toBe(text);
  });

  it("says there is no connection when the request never left", () => {
    expect(authErrorText(new TypeError("Failed to fetch"))).toBe("Auth.offline");
  });

  it("says the same for a wrong email and a wrong password, so nobody learns who has an account", () => {
    expect(en.Auth.errWrongLogin).toMatch(/email or password/i);
    expect(ne.Auth.errWrongLogin).toMatch(/इमेल वा पासवर्ड/);
  });
});

describe("passwordErrorText", () => {
  it.each([
    [new ApiError(429, "error", ""), "Common.sendTooMany"],
    [new ApiError(422, "password_rejected", "This password is too common."), "Auth.errWeak"],
    [new ApiError(500, "error", ""), "Common.sendServer"],
    [new TypeError("Failed to fetch"), "Auth.offline"],
  ])("%s gives %s", (error, text) => expect(passwordErrorText(error)).toBe(text));
});
