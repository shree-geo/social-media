"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { Button } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Field } from "@/components/molecules/form-fields";
import { PasswordInput } from "@/components/password-input";
import { routes } from "@/config/routes";
import type { Realm } from "@/lib/api";
import { AUTH_PATHS as PATHS, useChangePassword, useFirstLogin, useForgotPassword, useLinkPassword, useLogin, useVerifyEmail } from "@/lib/use-auth-forms";

/** The log in pages as they look. What they do is in `lib/use-auth-forms.ts`. */

export function LoginForm({ realm, title, intro }: { realm: Realm; title: string; intro: string }) {
  const t = useTranslations("Auth");
  const { error, form, submitPassword, needsCode, code } = useLogin(realm);

  if (needsCode) {
    return (
      <>
        <h1 className="font-display text-2xl font-semibold text-ink">{t("twoStepTitle")}</h1>
        <p className="mt-1 mb-8 text-ink-muted">
          {code.isRecovery ? t("recoveryIntro") : t("codeIntro")}
        </p>
        <form onSubmit={code.submit} noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <Field
            label={code.isRecovery ? t("recoveryCode") : t("sixDigit")}
            value={code.value}
            onChange={(e) => code.set(e.target.value)}
            inputMode={code.isRecovery ? "text" : "numeric"}
            autoComplete="one-time-code"
            autoFocus
            maxLength={code.isRecovery ? 20 : 7}
          />
          <Button type="submit" loading={code.busy} className="mt-2 w-full">
            {t("continue")}
          </Button>
        </form>
        <div className="mt-5 flex justify-between text-sm">
          <button type="button" className="text-primary hover:underline" onClick={code.switchKind}>
            {code.isRecovery ? t("useAuthenticator") : t("lostPhone")}
          </button>
          <button type="button" className="text-ink-muted hover:underline" onClick={code.cancel}>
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
      <form onSubmit={submitPassword} noValidate>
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
  const { email, setEmail, sent, error, busy, submit } = useForgotPassword(realm);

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

/** The page behind an emailed link: "set your password" (new account) or "reset your password". */
export function LinkPasswordForm({ realm, mode, token }: { realm: Realm; mode: "set" | "reset"; token: string }) {
  const t = useTranslations("Auth");
  const { info, error, done, form, submit } = useLinkPassword(realm, mode, token);
  const { errors } = form.formState;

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
      <form onSubmit={submit} noValidate>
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
  const state = useVerifyEmail(token);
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
  const first = useFirstLogin(realm);
  if (first === null) return <p className="text-ink-muted">{t("oneMoment")}</p>;
  return <ChangePasswordForm realm={realm} firstLogin={first} />;
}

export function ChangePasswordForm({ realm, firstLogin }: { realm: Realm; firstLogin: boolean }) {
  const t = useTranslations("Auth");
  const { error, form, submit } = useChangePassword(realm);
  const { errors } = form.formState;

  return (
    <>
      <h1 className="font-display text-2xl font-semibold text-ink">{firstLogin ? t("setOwnTitle") : t("changeTitle")}</h1>
      <p className="mt-1 mb-8 text-ink-muted">
        {firstLogin ? t("tempIntro") : t("changeIntro")}
      </p>
      <form onSubmit={submit} noValidate>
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
