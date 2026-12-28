"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Field } from "@/components/molecules/form-fields";
import { PasswordInput } from "@/components/password-input";
import { routes } from "@/config/routes";
import { ApiError, api, type LinkInfo, type Realm, type SessionResponse } from "@/lib/api";

const PATHS: Record<Realm, { api: string; login: string; changePassword: string; home: string; changePage: string; loginPage: string; forgotPage: string; accountPage: string }> = {
  tenant: {
    api: "/api/v1/auth",
    login: "/api/v1/auth/login",
    changePassword: "/api/v1/auth/change-password",
    home: "/dashboard",
    changePage: routes.changePassword,
    loginPage: routes.login,
    forgotPage: routes.forgotPassword,
    accountPage: "/account",
  },
  platform: {
    api: "/api/v1/platform/auth",
    login: "/api/v1/platform/auth/login",
    changePassword: "/api/v1/platform/auth/change-password",
    home: "/admin/overview",
    changePage: "/admin/change-password",
    loginPage: "/admin/login",
    forgotPage: "/admin/forgot-password",
    accountPage: "/admin/account",
  },
};

type T = ReturnType<typeof useTranslations<"Auth">>;

const loginSchema = (t: T) =>
  z.object({
    email: z.email(t("errEmail")),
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

export function LoginForm({ realm, title, intro }: { realm: Realm; title: string; intro: string }) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const schema = useMemo(() => loginSchema(t), [t]);
  const form = useForm<z.infer<ReturnType<typeof loginSchema>>>({ resolver: zodResolver(schema) });

  function arrive(session: SessionResponse) {
    router.replace(session.must_change_password ? PATHS[realm].changePage : PATHS[realm].home);
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const session = await api<SessionResponse>(realm, "POST", PATHS[realm].login, values);
      if (session.mfa_required && session.mfa_challenge) setChallenge(session.mfa_challenge);
      else arrive(session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("offline"));
    }
  });

  async function submitCode(event: React.FormEvent) {
    event.preventDefault();
    if (!challenge || !code.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const session = await api<SessionResponse>(realm, "POST", `${PATHS[realm].api}/login/mfa`, {
        challenge,
        ...(useRecovery ? { recovery_code: code.trim() } : { code: code.replace(/\s/g, "") }),
      });
      arrive(session);
    } catch (err) {
      if (err instanceof ApiError && err.code === "mfa_challenge_invalid") {
        setChallenge(null);
        setCode("");
      }
      setError(err instanceof ApiError ? err.message : t("offline"));
    } finally {
      setBusy(false);
    }
  }

  if (challenge) {
    return (
      <>
        <h1 className="font-display text-2xl font-semibold text-ink">{t("twoStepTitle")}</h1>
        <p className="mt-1 mb-8 text-ink-muted">
          {useRecovery ? t("recoveryIntro") : t("codeIntro")}
        </p>
        <form onSubmit={submitCode} noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <Field
            label={useRecovery ? t("recoveryCode") : t("sixDigit")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode={useRecovery ? "text" : "numeric"}
            autoComplete="one-time-code"
            autoFocus
            maxLength={useRecovery ? 20 : 7}
          />
          <Button type="submit" loading={busy} className="mt-2 w-full">
            {t("continue")}
          </Button>
        </form>
        <div className="mt-5 flex justify-between text-sm">
          <button type="button" className="text-primary hover:underline" onClick={() => { setUseRecovery(!useRecovery); setCode(""); setError(null); }}>
            {useRecovery ? t("useAuthenticator") : t("lostPhone")}
          </button>
          <button type="button" className="text-ink-muted hover:underline" onClick={() => { setChallenge(null); setCode(""); setError(null); }}>
            {t("back")}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-ink">{title}</h1>
      <p className="mt-1 mb-8 text-ink-muted">{intro}</p>
      <form onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <Field
          label={t("email")}
          type="email"
          autoComplete="username"
          inputMode="email"
          error={form.formState.errors.email?.message}
          {...form.register("email")}
        />
        <PasswordInput
          label={t("password")}
          autoComplete="current-password"
          error={form.formState.errors.password?.message}
          {...form.register("password")}
        />
        <Button type="submit" loading={form.formState.isSubmitting} className="mt-2 w-full">
          {t("logIn")}
        </Button>
      </form>
      <p className="mt-5 text-sm">
        <Link href={PATHS[realm].forgotPage} className="text-primary hover:underline">
          {t("forgotLink")}
        </Link>
      </p>
    </>
  );
}

/** "Forgot password": always says the same thing, so it can't be used to find out who has an account. */
export function ForgotPasswordForm({ realm }: { realm: Realm }) {
  const t = useTranslations("Auth");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api(realm, "POST", `${PATHS[realm].api}/forgot-password`, { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 422 ? t("errEmailDot") : err instanceof ApiError ? err.message : t("offline"));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <>
        <h1 className="font-display text-2xl font-semibold text-ink">{t("checkEmailTitle")}</h1>
        <p className="mt-1 mb-6 text-ink-muted">
          {t("checkEmailText", { email: email.trim() })}
        </p>
        <Link href={PATHS[realm].loginPage} className="text-sm text-primary hover:underline">
          {t("backToLogin")}
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-ink">{t("forgotTitle")}</h1>
      <p className="mt-1 mb-8 text-ink-muted">{t("forgotIntro")}</p>
      <form onSubmit={submit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <Field label={t("email")} type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Button type="submit" loading={busy} className="mt-2 w-full">
          {t("sendLink")}
        </Button>
      </form>
      <p className="mt-5 text-sm">
        <Link href={PATHS[realm].loginPage} className="text-ink-muted hover:underline">
          {t("backToLogin")}
        </Link>
      </p>
    </>
  );
}

const NO_LINK: LinkInfo = { valid: false, purpose: null, email: null, full_name: null };

/** The page behind an emailed link: "set your password" (new account) or "reset your password". */
export function LinkPasswordForm({ realm, mode, token }: { realm: Realm; mode: "set" | "reset"; token: string }) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [info, setInfo] = useState<LinkInfo | null>(token ? null : NO_LINK);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const schema = useMemo(() => newPasswordSchema(t), [t]);
  const form = useForm<z.infer<ReturnType<typeof newPasswordSchema>>>({ resolver: zodResolver(schema) });
  const { errors } = form.formState;

  useEffect(() => {
    if (!token) return;
    api<LinkInfo>(realm, "POST", `${PATHS[realm].api}/link-info`, { token })
      .then(setInfo)
      .catch(() => setInfo(NO_LINK));
  }, [realm, token]);

  const onSubmit = form.handleSubmit(async ({ new_password }) => {
    setError(null);
    try {
      await api(realm, "POST", `${PATHS[realm].api}/${mode === "set" ? "set-password" : "reset-password"}`, { token, new_password });
      setDone(true);
      setTimeout(() => router.replace(PATHS[realm].loginPage), 2500);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("offline"));
    }
  });

  if (info === null) return <p className="text-ink-muted">{t("checking")}</p>;
  if (!info.valid) {
    return (
      <>
        <h1 className="font-display text-2xl font-semibold text-ink">{t("badLinkTitle")}</h1>
        <p className="mt-1 mb-6 text-ink-muted">
          {mode === "reset" ? t("badLinkReset") : t("badLinkSet")}
        </p>
        <Link href={mode === "reset" ? PATHS[realm].forgotPage : PATHS[realm].loginPage} className="text-sm font-medium text-primary hover:underline">
          {mode === "reset" ? t("sendNewLink") : t("goToLogin")}
        </Link>
      </>
    );
  }
  if (done) {
    return (
      <>
        <h1 className="font-display text-2xl font-semibold text-ink">{t("savedTitle")}</h1>
        <p className="mt-1 mb-6 text-ink-muted">{t("takingYou")}</p>
        <Link href={PATHS[realm].loginPage} className="text-sm font-medium text-primary hover:underline">
          {t("logInNow")}
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-ink">{mode === "set" ? t("chooseTitle") : t("chooseNewTitle")}</h1>
      <p className="mt-1 mb-8 text-ink-muted">
        {t.rich(info.full_name ? "willLoginNamed" : "willLogin", {
          name: info.full_name ?? "",
          email: info.email ?? "",
          b: (chunks) => <strong className="font-semibold text-ink">{chunks}</strong>,
        })}
      </p>
      <form onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <PasswordInput
          label={t("newPassword")}
          autoComplete="new-password"
          hint={t("passwordHint")}
          error={errors.new_password?.message}
          {...form.register("new_password")}
        />
        <PasswordInput label={t("typeAgain")} autoComplete="new-password" error={errors.confirm?.message} {...form.register("confirm")} />
        <Button type="submit" loading={form.formState.isSubmitting} className="mt-2 w-full">
          {t("savePassword")}
        </Button>
      </form>
    </>
  );
}

/** The page behind the "confirm your email" link. */
export function VerifyEmailCard({ token }: { token: string }) {
  const t = useTranslations("Auth");
  const [state, setState] = useState<"working" | "ok" | "bad">(token ? "working" : "bad");
  useEffect(() => {
    if (!token) return;
    api("tenant", "POST", "/api/v1/auth/verify-email", { token })
      .then(() => setState("ok"))
      .catch(() => setState("bad"));
  }, [token]);
  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-ink">
        {state === "working" ? t("confirming") : state === "ok" ? t("emailConfirmed") : t("badLinkTitle")}
      </h1>
      <p className="mt-1 mb-6 text-ink-muted">
        {state === "ok" ? t("thankYou") : state === "bad" ? t("verifyBad") : t("oneMoment")}
      </p>
      {state !== "working" && (
        <Link href={routes.login} className="text-sm font-medium text-primary hover:underline">
          {t("goToLogin")}
        </Link>
      )}
    </>
  );
}

/** Change password from My account, or the forced first change for older accounts with a temporary password. */
export function ChangePasswordScreen({ realm }: { realm: Realm }) {
  const t = useTranslations("Auth");
  const [first, setFirst] = useState<boolean | null>(null);
  useEffect(() => {
    api<{ must_change_password: boolean }>(realm, "GET", `${PATHS[realm].api}/me`)
      .then((me) => setFirst(me.must_change_password))
      .catch(() => setFirst(false));
  }, [realm]);
  if (first === null) return <p className="text-ink-muted">{t("oneMoment")}</p>;
  return <ChangePasswordForm realm={realm} firstLogin={first} />;
}

export function ChangePasswordForm({ realm, firstLogin }: { realm: Realm; firstLogin: boolean }) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => changeSchema(t), [t]);
  const form = useForm<z.infer<ReturnType<typeof changeSchema>>>({ resolver: zodResolver(schema) });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(async ({ current_password, new_password }) => {
    setError(null);
    try {
      await api<SessionResponse>(realm, "POST", PATHS[realm].changePassword, { current_password, new_password });
      router.replace(PATHS[realm].home);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && err.code === "unauthorized") {
        router.replace(PATHS[realm].loginPage);
        return;
      }
      setError(err instanceof ApiError ? err.message : t("offline"));
    }
  });

  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-ink">{firstLogin ? t("setOwnTitle") : t("changeTitle")}</h1>
      <p className="mt-1 mb-8 text-ink-muted">
        {firstLogin ? t("tempIntro") : t("changeIntro")}
      </p>
      <form onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <PasswordInput
          label={firstLogin ? t("tempPassword") : t("currentPassword")}
          autoComplete="current-password"
          error={errors.current_password?.message}
          {...form.register("current_password")}
        />
        <PasswordInput
          label={t("newPassword")}
          autoComplete="new-password"
          hint={t("passwordHint")}
          error={errors.new_password?.message}
          {...form.register("new_password")}
        />
        <PasswordInput
          label={t("typeNewAgain")}
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...form.register("confirm")}
        />
        <Button type="submit" loading={form.formState.isSubmitting} className="mt-2 w-full">
          {t("savePassword")}
        </Button>
      </form>
    </>
  );
}
