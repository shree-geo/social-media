"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { routes } from "@/config/routes";
import { authErrorText, passwordErrorText } from "@/lib/auth-errors";
import { ApiError, api, type LinkInfo, type Realm, type SessionResponse } from "@/lib/api";

/**
 * What the log in pages do, without how they look: rules, requests, answers and where to go next.
 * `components/password-forms.tsx` draws them, for the shop (`tenant`) and for our team (`platform`).
 */

export const AUTH_PATHS: Record<Realm, { api: string; home: string; changePage: string; loginPage: string; forgotPage: string }> = {
  tenant: {
    api: "/api/v1/auth",
    home: "/dashboard",
    changePage: routes.changePassword,
    loginPage: routes.login,
    forgotPage: routes.forgotPassword,
  },
  platform: {
    api: "/api/v1/platform/auth",
    home: "/admin/overview",
    changePage: "/admin/change-password",
    loginPage: "/admin/login",
    forgotPage: "/admin/forgot-password",
  },
};

type T = ReturnType<typeof useTranslations<"Auth">>;

const loginSchema = (t: T) =>
  z.object({
    email: z.string().min(1, t("errEmailMissing")).pipe(z.email(t("errEmail"))),
    password: z.string().min(1, t("errPassword")),
  });

const newPasswordSchema = (t: T) =>
  z
    .object({ new_password: z.string().min(10, t("errMin10")), confirm: z.string() })
    .refine((v) => v.new_password === v.confirm, { path: ["confirm"], message: t("errMismatch") });

const changeSchema = (t: T) =>
  z
    .object({
      current_password: z.string().min(1, t("errCurrent")),
      new_password: z.string().min(10, t("errMin10")),
      confirm: z.string(),
    })
    .refine((v) => v.new_password === v.confirm, { path: ["confirm"], message: t("errMismatch") });

/** Email and password, then the two-step code when the account has it. */
export function useLogin(realm: Realm) {
  const t = useTranslations("Auth");
  const text = useTranslations();
  const router = useRouter();
  const paths = AUTH_PATHS[realm];
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const schema = useMemo(() => loginSchema(t), [t]);
  const form = useForm<z.infer<ReturnType<typeof loginSchema>>>({ resolver: zodResolver(schema) });

  function arrive(session: SessionResponse) {
    router.replace(session.must_change_password ? paths.changePage : paths.home);
  }

  const submitPassword = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const session = await api<SessionResponse>(realm, "POST", `${paths.api}/login`, values);
      if (session.mfa_required && session.mfa_challenge) setChallenge(session.mfa_challenge);
      else arrive(session);
    } catch (err) {
      setError(text(authErrorText(err)));
    }
  });

  async function submitCode(event: FormEvent) {
    event.preventDefault();
    if (!challenge || !code.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const session = await api<SessionResponse>(realm, "POST", `${paths.api}/login/mfa`, {
        challenge,
        ...(useRecovery ? { recovery_code: code.trim() } : { code: code.replace(/\s/g, "") }),
      });
      arrive(session);
    } catch (err) {
      if (err instanceof ApiError && err.code === "mfa_challenge_invalid") {
        setChallenge(null);
        setCode("");
      }
      setError(text(authErrorText(err)));
    } finally {
      setBusy(false);
    }
  }

  return {
    error,
    form,
    submitPassword,
    /** The password was right and a code is needed now. */
    needsCode: challenge !== null,
    code: {
      value: code,
      set: setCode,
      submit: submitCode,
      busy,
      /** A recovery code in place of the code from the app. */
      isRecovery: useRecovery,
      switchKind() {
        setUseRecovery(!useRecovery);
        setCode("");
        setError(null);
      },
      /** Back to email and password. */
      cancel() {
        setChallenge(null);
        setCode("");
        setError(null);
      },
    },
  };
}

/** Always answers the same, so it can't be used to find out who has an account. */
export function useForgotPassword(realm: Realm) {
  const t = useTranslations("Auth");
  const text = useTranslations();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<"no" | "yes" | "again">("no");
  /** `field`: something is wrong with the email itself. */
  const [error, setError] = useState<{ field?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim()) {
      setError({ field: t("errEmailMissing") });
      return;
    }
    setError({});
    setBusy(true);
    try {
      await api(realm, "POST", `${AUTH_PATHS[realm].api}/forgot-password`, { email: email.trim() });
      setSent("yes");
    } catch (err) {
      setError(err instanceof ApiError && err.status === 422 ? { field: t("errEmail") } : { form: text(passwordErrorText(err)) });
    } finally {
      setBusy(false);
    }
  }

  return {
    email,
    setEmail,
    sent: sent === "yes",
    /** Back from the "sent" message, to change the email. */
    again: sent === "again",
    tryAgain: () => setSent("again"),
    error,
    busy,
    submit,
  };
}

/** The server looked at the link and said no. Anything else, such as no internet, says nothing about the link. */
const isRefused = (err: unknown) => err instanceof ApiError && err.status < 500 && err.status !== 429;

const NO_LINK: LinkInfo = { valid: false, purpose: null, email: null, full_name: null };

/**
 * An emailed link: "set your password" (new account) or "reset your password". `info` is null while we check the link.
 * `checkFailed` is why we could not check it, such as no internet. The link itself may still be good.
 */
export function useLinkPassword(realm: Realm, mode: "set" | "reset", token: string) {
  const t = useTranslations("Auth");
  const text = useTranslations();
  const router = useRouter();
  const [info, setInfo] = useState<LinkInfo | null>(token ? null : NO_LINK);
  const [checkError, setCheckError] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const schema = useMemo(() => newPasswordSchema(t), [t]);
  const form = useForm<z.infer<ReturnType<typeof newPasswordSchema>>>({ resolver: zodResolver(schema) });

  const check = useCallback(
    () =>
      api<LinkInfo>(realm, "POST", `${AUTH_PATHS[realm].api}/link-info`, { token })
        .then(setInfo)
        .catch((err: unknown) => {
          if (isRefused(err)) setInfo(NO_LINK);
          else setCheckError(err);
        }),
    [realm, token],
  );
  useEffect(() => {
    if (token) void check();
  }, [token, check]);

  const submit = form.handleSubmit(async ({ new_password }) => {
    setError(null);
    try {
      await api(realm, "POST", `${AUTH_PATHS[realm].api}/${mode === "set" ? "set-password" : "reset-password"}`, { token, new_password });
      setDone(true);
      setTimeout(() => router.replace(AUTH_PATHS[realm].loginPage), 2500);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : null;
      if (code === "link_invalid") setInfo(NO_LINK);
      else if (code === "password_rejected") form.setError("new_password", { message: text(passwordErrorText(err)) }, { shouldFocus: true });
      else setError(text(passwordErrorText(err)));
    }
  });

  return {
    info,
    checkFailed: checkError ? text(passwordErrorText(checkError)) : null,
    checkAgain() {
      setCheckError(null);
      void check();
    },
    error,
    done,
    form,
    submit,
  };
}

/** The "confirm your email" link. `checkFailed` is as in `useLinkPassword`. */
export function useVerifyEmail(token: string) {
  const text = useTranslations();
  const [state, setState] = useState<"working" | "ok" | "bad">(token ? "working" : "bad");
  const [checkError, setCheckError] = useState<unknown>(null);
  const check = useCallback(
    () =>
      api("tenant", "POST", "/api/v1/auth/verify-email", { token })
        .then(() => setState("ok"))
        .catch((err: unknown) => {
          if (isRefused(err)) setState("bad");
          else setCheckError(err);
        }),
    [token],
  );
  useEffect(() => {
    if (token) void check();
  }, [token, check]);
  return {
    state,
    checkFailed: checkError ? text(passwordErrorText(checkError)) : null,
    checkAgain() {
      setCheckError(null);
      void check();
    },
  };
}

/** Is this the forced first change, for older accounts with a temporary password? Null while we ask. */
export function useFirstLogin(realm: Realm) {
  const [first, setFirst] = useState<boolean | null>(null);
  useEffect(() => {
    api<{ must_change_password: boolean }>(realm, "GET", `${AUTH_PATHS[realm].api}/me`)
      .then((me) => setFirst(me.must_change_password))
      .catch(() => setFirst(false));
  }, [realm]);
  return first;
}

export function useChangePassword(realm: Realm) {
  const t = useTranslations("Auth");
  const text = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => changeSchema(t), [t]);
  const form = useForm<z.infer<ReturnType<typeof changeSchema>>>({ resolver: zodResolver(schema) });

  const submit = form.handleSubmit(async ({ current_password, new_password }) => {
    setError(null);
    try {
      await api<SessionResponse>(realm, "POST", `${AUTH_PATHS[realm].api}/change-password`, { current_password, new_password });
      router.replace(AUTH_PATHS[realm].home);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && err.code === "unauthorized") {
        router.replace(AUTH_PATHS[realm].loginPage);
        return;
      }
      const code = err instanceof ApiError ? err.code : null;
      if (code === "invalid_credentials") form.setError("current_password", { message: t("errCurrentWrong") }, { shouldFocus: true });
      else if (code === "password_rejected") {
        const message = new_password === current_password ? t("errSame") : text(passwordErrorText(err));
        form.setError("new_password", { message }, { shouldFocus: true });
      } else setError(text(passwordErrorText(err)));
    }
  });

  return { error, form, submit };
}
