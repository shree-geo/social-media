"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Field } from "@/components/molecules/form-fields";
import { PasswordInput } from "@/components/password-input";
import { ApiError, api, type LinkInfo, type Realm, type SessionResponse } from "@/lib/api";

const PATHS: Record<Realm, { api: string; login: string; changePassword: string; home: string; changePage: string; loginPage: string; forgotPage: string; accountPage: string }> = {
  tenant: {
    api: "/api/v1/auth",
    login: "/api/v1/auth/login",
    changePassword: "/api/v1/auth/change-password",
    home: "/dashboard",
    changePage: "/change-password",
    loginPage: "/login",
    forgotPage: "/forgot-password",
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

const OFFLINE = "Can't reach the server. Check your internet connection and try again.";

const loginSchema = z.object({
  email: z.email("Enter the email address you log in with"),
  password: z.string().min(1, "Enter your password"),
});

export function LoginForm({ realm, title, intro }: { realm: Realm; title: string; intro: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });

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
      setError(err instanceof ApiError ? err.message : OFFLINE);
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
      setError(err instanceof ApiError ? err.message : OFFLINE);
    } finally {
      setBusy(false);
    }
  }

  if (challenge) {
    return (
      <>
        <h1 className="font-display text-2xl font-semibold text-ink">Two-step login</h1>
        <p className="mt-1 mb-8 text-ink-muted">
          {useRecovery ? "Enter one of your recovery codes. Each works once." : "Open your authenticator app and enter the 6-digit code."}
        </p>
        <form onSubmit={submitCode} noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <Field
            label={useRecovery ? "Recovery code" : "6-digit code"}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode={useRecovery ? "text" : "numeric"}
            autoComplete="one-time-code"
            autoFocus
            maxLength={useRecovery ? 20 : 7}
          />
          <Button type="submit" loading={busy} className="mt-2 w-full">
            Continue
          </Button>
        </form>
        <div className="mt-5 flex justify-between text-sm">
          <button type="button" className="text-primary hover:underline" onClick={() => { setUseRecovery(!useRecovery); setCode(""); setError(null); }}>
            {useRecovery ? "Use my authenticator app" : "I lost my phone"}
          </button>
          <button type="button" className="text-ink-muted hover:underline" onClick={() => { setChallenge(null); setCode(""); setError(null); }}>
            Back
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
          label="Email"
          type="email"
          autoComplete="username"
          inputMode="email"
          error={form.formState.errors.email?.message}
          {...form.register("email")}
        />
        <PasswordInput
          label="Password"
          autoComplete="current-password"
          error={form.formState.errors.password?.message}
          {...form.register("password")}
        />
        <Button type="submit" loading={form.formState.isSubmitting} className="mt-2 w-full">
          Log in
        </Button>
      </form>
      <p className="mt-5 text-sm">
        <Link href={PATHS[realm].forgotPage} className="text-primary hover:underline">
          Forgot your password?
        </Link>
      </p>
    </>
  );
}

/** "Forgot password": always says the same thing, so it can't be used to find out who has an account. */
export function ForgotPasswordForm({ realm }: { realm: Realm }) {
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
      setError(err instanceof ApiError && err.status === 422 ? "Enter the email address you log in with." : err instanceof ApiError ? err.message : OFFLINE);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <>
        <h1 className="font-display text-2xl font-semibold text-ink">Check your email</h1>
        <p className="mt-1 mb-6 text-ink-muted">
          If {email.trim()} has an account, we&apos;ve sent a link to choose a new password. It works once, for 1 hour. Check your spam folder too.
        </p>
        <Link href={PATHS[realm].loginPage} className="text-sm text-primary hover:underline">
          Back to log in
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-ink">Forgot your password?</h1>
      <p className="mt-1 mb-8 text-ink-muted">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      <form onSubmit={submit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Email" type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Button type="submit" loading={busy} className="mt-2 w-full">
          Send me the link
        </Button>
      </form>
      <p className="mt-5 text-sm">
        <Link href={PATHS[realm].loginPage} className="text-ink-muted hover:underline">
          Back to log in
        </Link>
      </p>
    </>
  );
}

const NO_LINK: LinkInfo = { valid: false, purpose: null, email: null, full_name: null };

const newPasswordSchema = z
  .object({ new_password: z.string().min(10, "Use at least 10 characters"), confirm: z.string() })
  .refine((v) => v.new_password === v.confirm, { path: ["confirm"], message: "The two passwords don't match" });

/** The page behind an emailed link: "set your password" (new account) or "reset your password". */
export function LinkPasswordForm({ realm, mode, token }: { realm: Realm; mode: "set" | "reset"; token: string }) {
  const router = useRouter();
  const [info, setInfo] = useState<LinkInfo | null>(token ? null : NO_LINK);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const form = useForm<z.infer<typeof newPasswordSchema>>({ resolver: zodResolver(newPasswordSchema) });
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
      setError(err instanceof ApiError ? err.message : OFFLINE);
    }
  });

  if (info === null) return <p className="text-ink-muted">Checking your link…</p>;
  if (!info.valid) {
    return (
      <>
        <h1 className="font-display text-2xl font-semibold text-ink">This link doesn&apos;t work</h1>
        <p className="mt-1 mb-6 text-ink-muted">
          It has expired or was already used. {mode === "reset" ? "Ask for a new one below." : "Ask whoever added you to send a new link, or use “Forgot your password?” on the login page."}
        </p>
        <Link href={mode === "reset" ? PATHS[realm].forgotPage : PATHS[realm].loginPage} className="text-sm font-medium text-primary hover:underline">
          {mode === "reset" ? "Send me a new link" : "Go to log in"}
        </Link>
      </>
    );
  }
  if (done) {
    return (
      <>
        <h1 className="font-display text-2xl font-semibold text-ink">Password saved</h1>
        <p className="mt-1 mb-6 text-ink-muted">Taking you to log in…</p>
        <Link href={PATHS[realm].loginPage} className="text-sm font-medium text-primary hover:underline">
          Log in now
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-ink">{mode === "set" ? "Choose your password" : "Choose a new password"}</h1>
      <p className="mt-1 mb-8 text-ink-muted">
        {info.full_name ? `${info.full_name}, ` : ""}you&apos;ll log in with <strong className="font-semibold text-ink">{info.email}</strong>.
      </p>
      <form onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <PasswordInput
          label="New password"
          autoComplete="new-password"
          hint="At least 10 characters. A short sentence is easy to remember and hard to guess."
          error={errors.new_password?.message}
          {...form.register("new_password")}
        />
        <PasswordInput label="Type it again" autoComplete="new-password" error={errors.confirm?.message} {...form.register("confirm")} />
        <Button type="submit" loading={form.formState.isSubmitting} className="mt-2 w-full">
          Save password
        </Button>
      </form>
    </>
  );
}

/** The page behind the "confirm your email" link. */
export function VerifyEmailCard({ token }: { token: string }) {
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
        {state === "working" ? "Confirming…" : state === "ok" ? "Email confirmed" : "This link doesn't work"}
      </h1>
      <p className="mt-1 mb-6 text-ink-muted">
        {state === "ok"
          ? "Thank you. Your email address is confirmed."
          : state === "bad"
            ? "It has expired or was already used. Log in and ask for a new one from My account."
            : "One moment."}
      </p>
      {state !== "working" && (
        <Link href="/login" className="text-sm font-medium text-primary hover:underline">
          Go to log in
        </Link>
      )}
    </>
  );
}

const changeSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password"),
    new_password: z.string().min(10, "Use at least 10 characters"),
    confirm: z.string(),
  })
  .refine((v) => v.new_password === v.confirm, { path: ["confirm"], message: "The two passwords don't match" });

/** Change password from My account, or the forced first change for older accounts with a temporary password. */
export function ChangePasswordScreen({ realm }: { realm: Realm }) {
  const [first, setFirst] = useState<boolean | null>(null);
  useEffect(() => {
    api<{ must_change_password: boolean }>(realm, "GET", `${PATHS[realm].api}/me`)
      .then((me) => setFirst(me.must_change_password))
      .catch(() => setFirst(false));
  }, [realm]);
  if (first === null) return <p className="text-ink-muted">One moment…</p>;
  return <ChangePasswordForm realm={realm} firstLogin={first} />;
}

export function ChangePasswordForm({ realm, firstLogin }: { realm: Realm; firstLogin: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof changeSchema>>({ resolver: zodResolver(changeSchema) });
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
      setError(err instanceof ApiError ? err.message : OFFLINE);
    }
  });

  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-ink">{firstLogin ? "Set your own password" : "Change password"}</h1>
      <p className="mt-1 mb-8 text-ink-muted">
        {firstLogin
          ? "Your temporary password works only once. Choose a password only you know."
          : "Choose a new password. You'll stay logged in on this device."}
      </p>
      <form onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <PasswordInput
          label={firstLogin ? "Temporary password" : "Current password"}
          autoComplete="current-password"
          error={errors.current_password?.message}
          {...form.register("current_password")}
        />
        <PasswordInput
          label="New password"
          autoComplete="new-password"
          hint="At least 10 characters. A short sentence is easy to remember and hard to guess."
          error={errors.new_password?.message}
          {...form.register("new_password")}
        />
        <PasswordInput
          label="Type the new password again"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...form.register("confirm")}
        />
        <Button type="submit" loading={form.formState.isSubmitting} className="mt-2 w-full">
          Save password
        </Button>
      </form>
    </>
  );
}
