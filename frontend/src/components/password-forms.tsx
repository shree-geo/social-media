"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { Button, buttonClass } from "@/components/atoms/button";
import { Alert } from "@/components/molecules/alert";
import { Field } from "@/components/molecules/form-fields";
import { PasswordInput } from "@/components/password-input";
import { brand } from "@/config/brand";
import { routes } from "@/config/routes";
import { useHydrated } from "@/hooks/use-hydrated";
import type { Realm } from "@/lib/api";
import { cx } from "@/lib/cx";
import { focusOnShow } from "@/lib/focus";
import { AUTH_PATHS as PATHS, useChangePassword, useFirstLogin, useForgotPassword, useLinkPassword, useLogin, useVerifyEmail } from "@/lib/use-auth-forms";

/** The log in pages as they look. What they do is in `lib/use-auth-forms.ts`. */

const TEXT_LINK = "font-medium text-focus underline underline-offset-3";
/** The main button, and the quieter way out beside it. */
const ACTIONS = "flex flex-wrap items-center gap-x-6 gap-y-2";
const ACTION_LINK = cx("inline-flex min-h-11 cursor-pointer items-center text-site-body", TEXT_LINK);

function AuthTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <>
      <h1 className="text-site-title-auth leading-(--sc-site-leading-section) font-semibold tracking-tight text-balance">{title}</h1>
      {children && <p className="mt-2.5 text-site-body text-ink-muted">{children}</p>}
    </>
  );
}

/** `post`, so the browser never writes a password into the page address, even if our code did not load. */
function AuthForm(props: Omit<ComponentProps<"form">, "method" | "noValidate" | "className">) {
  return <form method="post" noValidate className="mt-8 space-y-5" {...props} />;
}

/** Waits for the page to be ready: pressed earlier, the browser itself would send the form, not our code. */
function SubmitButton(props: Omit<ComponentProps<typeof Button>, "type" | "size" | "disabled">) {
  return <Button type="submit" size="site" disabled={!useHydrated()} {...props} />;
}

/** Small text under a line, below the form: what to do when you cannot go on. */
function AuthHelpText({ children }: { children: ReactNode }) {
  return <div className="mt-9 space-y-2.5 border-t border-line pt-5.5 text-site-small text-ink-muted">{children}</div>;
}

const contactLink = (words: ReactNode) => (
  <Link href={routes.contact} className={TEXT_LINK}>
    {words}
  </Link>
);

/** Email and password. Accounts with two-step then see the code form in the same place. */
export function LoginForm({ realm }: { realm: Realm }) {
  const t = useTranslations("Auth");
  const { error, form, submitPassword, needsCode, code } = useLogin(realm);
  const { errors, isSubmitting } = form.formState;
  const shop = realm === "tenant";

  if (needsCode) return <CodeForm code={code} error={error} shop={shop} />;
  return (
    <>
      <AuthTitle title={shop ? t("loginTitle") : t("adminLoginTitle")}>{!shop && t("adminLoginIntro")}</AuthTitle>
      <AuthForm onSubmit={submitPassword}>
        {error && <Alert size="site">{error}</Alert>}
        <Field
          size="site"
          label={t("email")}
          type="email"
          autoComplete="username"
          inputMode="email"
          placeholder={shop ? t("emailExample") : undefined}
          error={errors.email?.message}
          {...form.register("email")}
        />
        <PasswordInput
          size="site"
          label={t("password")}
          autoComplete="current-password"
          error={errors.password?.message}
          {...form.register("password")}
        />
        <div className={ACTIONS}>
          <SubmitButton loading={isSubmitting}>
            {t("logIn")}
          </SubmitButton>
          <Link href={PATHS[realm].forgotPage} className={ACTION_LINK}>
            {t("forgotLink")}
          </Link>
        </div>
      </AuthForm>
      {shop && (
        <AuthHelpText>
          <p>{t("firstTime")}</p>
          <p>{t.rich("noAccount", { link: contactLink })}</p>
        </AuthHelpText>
      )}
    </>
  );
}

/** Second step: the code from the phone, or a saved recovery code. `data-step` changes the sentence beside it, see `AuthPage`. */
function CodeForm({ code, error, shop }: { code: ReturnType<typeof useLogin>["code"]; error: string | null; shop: boolean }) {
  const t = useTranslations("Auth");
  const recovery = code.isRecovery;
  const switchKind = (words: ReactNode) => (
    <button type="button" onClick={code.switchKind} className={cx("cursor-pointer text-left", TEXT_LINK)}>
      {words}
    </button>
  );
  return (
    <div data-step="code">
      <AuthTitle title={recovery ? t("twoStepTitle") : t("codeTitle")}>{recovery ? t("recoveryIntro") : t("codeIntro", { brand: brand.name })}</AuthTitle>
      <AuthForm onSubmit={code.submit}>
        {error && <Alert size="site">{error}</Alert>}
        <Field
          key={recovery ? "recovery" : "app"}
          size="site"
          id="code"
          label={recovery ? t("recoveryCode") : t("code")}
          value={code.value}
          onChange={(e) => code.set(e.target.value)}
          inputMode={recovery ? "text" : "numeric"}
          autoComplete="one-time-code"
          autoFocus
          placeholder={recovery ? undefined : "000000"}
          maxLength={recovery ? 20 : 7}
          style={recovery ? undefined : { letterSpacing: "0.4em" }}
        />
        <div className={ACTIONS}>
          <SubmitButton loading={code.busy}>
            {t("continue")}
          </SubmitButton>
          <button type="button" onClick={code.cancel} className={ACTION_LINK}>
            {t("backToLogin")}
          </button>
        </div>
      </AuthForm>
      <AuthHelpText>
        <p>{recovery ? switchKind(t("useAuthenticator")) : t.rich("lostPhone", { link: switchKind })}</p>
        {shop && <p>{t.rich("noCodes", { link: contactLink })}</p>}
      </AuthHelpText>
    </div>
  );
}

/** "Forgot password": always says the same thing, so it can't be used to find out who has an account. */
export function ForgotPasswordForm({ realm }: { realm: Realm }) {
  const t = useTranslations("Auth");
  const { email, setEmail, sent, again, tryAgain, error, busy, submit } = useForgotPassword(realm);
  const back = (
    <Link href={PATHS[realm].loginPage} className={ACTION_LINK}>
      {t("backToLogin")}
    </Link>
  );
  return (
    <>
      <AuthTitle title={t("forgotTitle")}>{!sent && t("forgotIntro")}</AuthTitle>
      {sent ? (
        <div ref={focusOnShow} tabIndex={-1} className="mt-2.5 outline-none">
          <p role="status" className="mb-8 text-site-body">
            {t("forgotSent")}
          </p>
          <div className={ACTIONS}>
            <Button size="site" onClick={tryAgain}>
              {t("tryAnotherEmail")}
            </Button>
            {back}
          </div>
        </div>
      ) : (
        <AuthForm onSubmit={submit}>
          {error.form && <Alert size="site">{error.form}</Alert>}
          <Field
            size="site"
            id="email"
            label={t("email")}
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder={realm === "tenant" ? t("emailExample") : undefined}
            autoFocus={again}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error.field}
          />
          <div className={ACTIONS}>
            <SubmitButton loading={busy}>
              {t("sendLink")}
            </SubmitButton>
            {back}
          </div>
        </AuthForm>
      )}
      {realm === "tenant" && (
        <AuthHelpText>
          <p>{t("forgotStaff")}</p>
          <p>{t.rich("forgotOldEmail", { link: contactLink })}</p>
        </AuthHelpText>
      )}
    </>
  );
}

/** What happened, in place of a form. The keyboard and the screen reader go on from here. */
function AuthMessage({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div ref={focusOnShow} tabIndex={-1} className="outline-none">
      <AuthTitle title={title}>{text}</AuthTitle>
      <div className={cx("mt-8", ACTIONS)}>{children}</div>
    </div>
  );
}

/** We could not check a link, such as with no internet. The link may still be good. */
function CheckFailed({ text, onAgain }: { text: string; onAgain: () => void }) {
  const t = useTranslations("Auth");
  const states = useTranslations("States");
  return (
    <AuthMessage title={t("checkFailedTitle")} text={text}>
      <Button size="site" onClick={onAgain}>
        {states("tryAgain")}
      </Button>
    </AuthMessage>
  );
}

/** The page behind an emailed link: "set your password" (new account) or "reset your password". */
export function LinkPasswordForm({ realm, mode, token }: { realm: Realm; mode: "set" | "reset"; token: string }) {
  const t = useTranslations("Auth");
  const { info, checkFailed, checkAgain, error, done, form, submit } = useLinkPassword(realm, mode, token);
  const { errors, isSubmitting } = form.formState;
  const { loginPage, forgotPage } = PATHS[realm];

  if (checkFailed) return <CheckFailed text={checkFailed} onAgain={checkAgain} />;
  if (info === null) return <AuthTitle title={t("checking")} />;
  if (!info.valid) {
    return mode === "reset" ? (
      <AuthMessage title={t("badLinkTitle")} text={t("badLinkReset")}>
        <Link href={forgotPage} className={buttonClass("primary", "site")}>
          {t("sendNewLink")}
        </Link>
        <Link href={loginPage} className={ACTION_LINK}>
          {t("backToLogin")}
        </Link>
      </AuthMessage>
    ) : (
      <AuthMessage title={t("badLinkTitle")} text={t("badLinkSet")}>
        <Link href={loginPage} className={buttonClass("primary", "site")}>
          {t("goToLogin")}
        </Link>
      </AuthMessage>
    );
  }
  if (done) {
    return (
      <AuthMessage title={t("savedTitle")} text={t("takingYou")}>
        <Link href={loginPage} className={buttonClass("primary", "site")}>
          {t("logInNow")}
        </Link>
      </AuthMessage>
    );
  }
  return (
    <>
      <AuthTitle title={mode === "set" ? t("chooseTitle") : t("chooseNewTitle")}>
        {t.rich(info.full_name ? "willLoginNamed" : "willLogin", {
          name: info.full_name ?? "",
          email: info.email ?? "",
          b: (chunks) => <strong className="font-semibold wrap-anywhere text-ink">{chunks}</strong>,
        })}
      </AuthTitle>
      <AuthForm onSubmit={submit}>
        {error && <Alert size="site">{error}</Alert>}
        <PasswordInput
          size="site"
          label={t("newPassword")}
          autoComplete="new-password"
          hint={t("passwordHint")}
          error={errors.new_password?.message}
          {...form.register("new_password")}
        />
        <PasswordInput size="site" label={t("typeAgain")} autoComplete="new-password" error={errors.confirm?.message} {...form.register("confirm")} />
        <SubmitButton loading={isSubmitting}>
          {t("savePassword")}
        </SubmitButton>
      </AuthForm>
      {realm === "tenant" && (
        <AuthHelpText>
          <p>{t("neverAsk")}</p>
        </AuthHelpText>
      )}
    </>
  );
}

/** The page behind the "confirm your email" link. */
export function VerifyEmailCard({ token }: { token: string }) {
  const t = useTranslations("Auth");
  const { state, checkFailed, checkAgain } = useVerifyEmail(token);
  if (checkFailed) return <CheckFailed text={checkFailed} onAgain={checkAgain} />;
  if (state === "working") return <AuthTitle title={t("confirming")}>{t("oneMoment")}</AuthTitle>;
  return (
    <AuthMessage title={state === "ok" ? t("emailConfirmed") : t("badLinkTitle")} text={state === "ok" ? t("thankYou") : t("verifyBad")}>
      <Link href={routes.login} className={buttonClass("primary", "site")}>
        {t("goToLogin")}
      </Link>
    </AuthMessage>
  );
}

/** Change password from My account, or the forced first change for older accounts with a temporary password. */
export function ChangePasswordScreen({ realm }: { realm: Realm }) {
  const t = useTranslations("Auth");
  const first = useFirstLogin(realm);
  if (first === null) return <AuthTitle title={t("oneMoment")} />;
  return <ChangePasswordForm realm={realm} firstLogin={first} />;
}

function ChangePasswordForm({ realm, firstLogin }: { realm: Realm; firstLogin: boolean }) {
  const t = useTranslations("Auth");
  const { error, form, submit } = useChangePassword(realm);
  const { errors, isSubmitting } = form.formState;
  return (
    <>
      <AuthTitle title={firstLogin ? t("setOwnTitle") : t("changeTitle")}>{firstLogin ? t("tempIntro") : t("changeIntro")}</AuthTitle>
      <AuthForm onSubmit={submit}>
        {error && <Alert size="site">{error}</Alert>}
        <PasswordInput
          size="site"
          label={firstLogin ? t("tempPassword") : t("currentPassword")}
          autoComplete="current-password"
          error={errors.current_password?.message}
          {...form.register("current_password")}
        />
        <PasswordInput
          size="site"
          label={t("newPassword")}
          autoComplete="new-password"
          hint={t("passwordHint")}
          error={errors.new_password?.message}
          {...form.register("new_password")}
        />
        <PasswordInput
          size="site"
          label={t("typeNewAgain")}
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...form.register("confirm")}
        />
        <SubmitButton loading={isSubmitting}>
          {t("savePassword")}
        </SubmitButton>
      </AuthForm>
      {realm === "tenant" && (
        <AuthHelpText>
          <p>{t("neverAsk")}</p>
        </AuthHelpText>
      )}
    </>
  );
}
