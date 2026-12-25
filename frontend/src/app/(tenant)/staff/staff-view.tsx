"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Pencil, Plus, ShieldOff, UserCheck, UserCog, UserX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { Spinner } from "@/components/atoms/spinner";
import { LoginCard } from "@/components/login-card";
import { Alert } from "@/components/molecules/alert";
import { EmptyState } from "@/components/molecules/empty-state";
import { Checkbox, Field, SelectField } from "@/components/molecules/form-fields";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader, Panel } from "@/components/molecules/panel";
import { useMe, useRoleName } from "@/components/tenant-shell";
import { useLabels } from "@/hooks/use-labels";
import { ApiError, api, type LoginDetails } from "@/lib/api";
import { STAFF_ROLES, type StaffMember } from "@/lib/staff";

/** Server text as sent; our own fallback follows the screen language. */
function useMessage() {
  const t = useTranslations("Staff");
  return (e: unknown) => (e instanceof ApiError ? e.message : t("failed"));
}

function RoleSelect({ value, onChange, canGrantOwner }: { value: string; onChange: (v: string) => void; canGrantOwner: boolean }) {
  const t = useTranslations("Staff");
  const labels = useLabels();
  const roleName = useRoleName();
  return (
    <SelectField label={t("role")} value={value} onChange={(e) => onChange(e.target.value)} hint={STAFF_ROLES.includes(value as (typeof STAFF_ROLES)[number]) ? labels.roleHint(value) : undefined}>
      {STAFF_ROLES.filter((r) => canGrantOwner || r !== "OWNER").map((r) => (
        <option key={r} value={r}>
          {roleName([r])}
        </option>
      ))}
    </SelectField>
  );
}

function AddStaff({ canGrantOwner, onAdded }: { canGrantOwner: boolean; onAdded: (name: string, login: LoginDetails) => void }) {
  const t = useTranslations("Staff");
  const message = useMessage();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("SALES");
  const [sendEmail, setSendEmail] = useState(true);
  const add = useMutation({
    mutationFn: () =>
      api<LoginDetails>("tenant", "POST", "/api/v1/users", { full_name: name.trim(), email: email.trim(), phone: phone.trim() || null, role, send_email: sendEmail }),
    onSuccess: (login) => {
      onAdded(name.trim(), login);
      setOpen(false);
      setName("");
      setEmail("");
      setPhone("");
      setRole("SALES");
      qc.invalidateQueries({ queryKey: ["staff"] });
    },
  });

  if (!open) {
    return (
      <Button icon={Plus} onClick={() => setOpen(true)}>
        {t("addStaff")}
      </Button>
    );
  }
  return (
    <Panel title={t("addTitle")} className="mb-6">
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <Field label={t("fullName")} value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
        <Field label={t("email")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required hint={t("emailHint")} />
        <Field label={t("phoneOptional")} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
        <RoleSelect value={role} onChange={setRole} canGrantOwner={canGrantOwner} />
        <div className="sm:col-span-2">
          <Checkbox
            label={t("sendEmail")}
            hint={t("sendEmailHint")}
            checked={sendEmail}
            onChange={(e) => setSendEmail(e.target.checked)}
          />
        </div>
        {add.isError && (
          <div className="sm:col-span-2">
            <Alert>{message(add.error)}</Alert>
          </div>
        )}
        <div className="flex gap-3 sm:col-span-2">
          <Button type="submit" loading={add.isPending}>
            {t("createLogin")}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            {t("cancel")}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function EditStaff({ member, canGrantOwner, onDone }: { member: StaffMember; canGrantOwner: boolean; onDone: () => void }) {
  const t = useTranslations("Staff");
  const message = useMessage();
  const qc = useQueryClient();
  const [name, setName] = useState(member.full_name);
  const [phone, setPhone] = useState(member.phone ?? "");
  const [role, setRole] = useState(member.roles[0] ?? "VIEWER");
  const save = useMutation({
    mutationFn: () =>
      api<void>("tenant", "PATCH", `/api/v1/users/${member.user_id}`, { full_name: name.trim(), phone: phone.trim(), role }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff"] });
      onDone();
    },
  });
  return (
    <form
      className="grid gap-4 border-t border-line bg-sunken/40 px-5 py-4 sm:grid-cols-3"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Field label={t("fullName")} value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
      <Field label={t("phone")} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
      <RoleSelect value={role} onChange={setRole} canGrantOwner={canGrantOwner} />
      {save.isError && (
        <div className="sm:col-span-3">
          <Alert>{message(save.error)}</Alert>
        </div>
      )}
      <div className="flex gap-3 sm:col-span-3">
        <Button type="submit" size="sm" loading={save.isPending}>
          {t("save")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}

type Confirm = "disable" | "reset" | "mfa" | null;

function StaffRow({
  member,
  isSelf,
  canEdit,
  canGrantOwner,
  onLogin,
}: {
  member: StaffMember;
  isSelf: boolean;
  canEdit: boolean;
  canGrantOwner: boolean;
  onLogin: (name: string, login: LoginDetails) => void;
}) {
  const t = useTranslations("Staff");
  const roleName = useRoleName();
  const message = useMessage();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const disabled = member.status === "disabled";
  const refresh = () => qc.invalidateQueries({ queryKey: ["staff"] });
  const setStatus = useMutation({
    mutationFn: (status: "active" | "disabled") => api<void>("tenant", "PATCH", `/api/v1/users/${member.user_id}`, { status }),
    onSuccess: () => {
      setConfirm(null);
      refresh();
    },
  });
  const reset = useMutation({
    mutationFn: () => api<LoginDetails>("tenant", "POST", `/api/v1/users/${member.user_id}/reset-login`),
    onSuccess: (login) => {
      setConfirm(null);
      onLogin(member.full_name, login);
      refresh();
    },
  });
  const resetMfa = useMutation({
    mutationFn: () => api<void>("tenant", "POST", `/api/v1/users/${member.user_id}/reset-mfa`),
    onSuccess: () => {
      setConfirm(null);
      refresh();
    },
  });
  const error = setStatus.error ?? reset.error ?? resetMfa.error;

  return (
    <li className="border-b border-line last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
        <div className="min-w-0 flex-1 basis-56">
          <p className="truncate font-medium text-ink">
            {member.full_name}
            {isSelf && <span className="ml-2 text-sm font-normal text-ink-muted">{t("you")}</span>}
          </p>
          <p className="truncate text-sm text-ink-muted">{[member.email, member.phone].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="primary">{roleName(member.roles) || t("noRole")}</Pill>
          {disabled ? <Pill tone="danger">{t("disabled")}</Pill> : member.must_change_password ? <Pill tone="attention">{t("notLoggedIn")}</Pill> : <Pill tone="success">{t("active")}</Pill>}
        </div>
        {canEdit && !isSelf && (
          <div className="flex flex-wrap gap-1">
            {confirm === null && (
              <>
                <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing((v) => !v)}>
                  {t("edit")}
                </Button>
                <Button size="sm" variant="ghost" icon={KeyRound} onClick={() => setConfirm("reset")}>
                  {t("resetLogin")}
                </Button>
                {member.mfa_enabled && (
                  <Button size="sm" variant="ghost" icon={ShieldOff} onClick={() => setConfirm("mfa")}>
                    {t("resetTwoStep")}
                  </Button>
                )}
                {disabled ? (
                  <Button size="sm" variant="ghost" icon={UserCheck} loading={setStatus.isPending} onClick={() => setStatus.mutate("active")}>
                    {t("enable")}
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" icon={UserX} onClick={() => setConfirm("disable")}>
                    {t("disable")}
                  </Button>
                )}
              </>
            )}
            {confirm === "disable" && (
              <>
                <span className="self-center text-sm text-ink-muted">{t("loggedOutAtOnce")}</span>
                <Button size="sm" variant="danger" loading={setStatus.isPending} onClick={() => setStatus.mutate("disabled")}>
                  {t("yesDisable")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                  {t("cancel")}
                </Button>
              </>
            )}
            {confirm === "mfa" && (
              <>
                <span className="self-center text-sm text-ink-muted">{t("mfaExplain")}</span>
                <Button size="sm" variant="danger" loading={resetMfa.isPending} onClick={() => resetMfa.mutate()}>
                  {t("yesReset")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                  {t("cancel")}
                </Button>
              </>
            )}
            {confirm === "reset" && (
              <>
                <span className="self-center text-sm text-ink-muted">{t("resetExplain")}</span>
                <Button size="sm" variant="danger" loading={reset.isPending} onClick={() => reset.mutate()}>
                  {t("yesReset")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                  {t("cancel")}
                </Button>
              </>
            )}
          </div>
        )}
      </div>
      {error && (
        <div className="px-5">
          <Alert>{message(error)}</Alert>
        </div>
      )}
      {editing && <EditStaff member={member} canGrantOwner={canGrantOwner} onDone={() => setEditing(false)} />}
    </li>
  );
}

export function StaffView() {
  const t = useTranslations("Staff");
  const message = useMessage();
  const me = useMe();
  const staff = useQuery({ queryKey: ["staff"], queryFn: () => api<StaffMember[]>("tenant", "GET", "/api/v1/users") });
  const [login, setLogin] = useState<{ name: string; details: LoginDetails } | null>(null);
  const canManage = me.data?.permissions.includes("user.manage") ?? false;
  const iAmOwner = me.data?.roles.includes("OWNER") ?? false;

  return (
    <PageFrame width="default">
      <PageHeader title={t("title")} description={t("description")} />
      {me.data && !canManage && <Alert tone="info">{t("onlyOwner")}</Alert>}
      {canManage && (
        <>
          {login && <LoginCard name={login.name} login={login.details} onClose={() => setLogin(null)} />}
          <div className="mb-4">
            <AddStaff canGrantOwner={iAmOwner} onAdded={(name, details) => setLogin({ name, details })} />
          </div>
          {staff.isPending && <Spinner />}
          {staff.isError && <Alert>{message(staff.error)}</Alert>}
          {staff.data && staff.data.length === 0 && <EmptyState icon={UserCog} title={t("noStaff")} />}
          {staff.data && staff.data.length > 0 && (
            <ul className="overflow-hidden rounded-panel border border-line bg-surface">
              {staff.data.map((m) => (
                <StaffRow
                  key={m.user_id}
                  member={m}
                  isSelf={m.user_id === me.data?.user_id}
                  canEdit={iAmOwner || !m.roles.includes("OWNER")}
                  canGrantOwner={iAmOwner}
                  onLogin={(name, details) => setLogin({ name, details })}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </PageFrame>
  );
}
