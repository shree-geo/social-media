"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Pencil, Plus, ShieldOff, UserCheck, UserCog, UserX } from "lucide-react";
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
import { useMe } from "@/components/tenant-shell";
import { ApiError, api, type LoginDetails } from "@/lib/api";
import { STAFF_ROLES, roleLabel, type StaffMember } from "@/lib/staff";

const message = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

function RoleSelect({ value, onChange, canGrantOwner }: { value: string; onChange: (v: string) => void; canGrantOwner: boolean }) {
  return (
    <SelectField label="Role" value={value} onChange={(e) => onChange(e.target.value)} hint={STAFF_ROLES.find((r) => r.code === value)?.hint}>
      {STAFF_ROLES.filter((r) => canGrantOwner || r.code !== "OWNER").map((r) => (
        <option key={r.code} value={r.code}>
          {r.label}
        </option>
      ))}
    </SelectField>
  );
}

function AddStaff({ canGrantOwner, onAdded }: { canGrantOwner: boolean; onAdded: (name: string, login: LoginDetails) => void }) {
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
        Add staff
      </Button>
    );
  }
  return (
    <Panel title="Add a staff login" className="mb-6">
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required hint="They log in with this." />
        <Field label="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
        <RoleSelect value={role} onChange={setRole} canGrantOwner={canGrantOwner} />
        <div className="sm:col-span-2">
          <Checkbox
            label="Email them a link to choose their password"
            hint="Untick for someone without a working email (a rider, for example). You'll get a link to send on WhatsApp either way."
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
            Create login
          </Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function EditStaff({ member, canGrantOwner, onDone }: { member: StaffMember; canGrantOwner: boolean; onDone: () => void }) {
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
      <Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
      <Field label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
      <RoleSelect value={role} onChange={setRole} canGrantOwner={canGrantOwner} />
      {save.isError && (
        <div className="sm:col-span-3">
          <Alert>{message(save.error)}</Alert>
        </div>
      )}
      <div className="flex gap-3 sm:col-span-3">
        <Button type="submit" size="sm" loading={save.isPending}>
          Save
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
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
            {isSelf && <span className="ml-2 text-sm font-normal text-ink-muted">(you)</span>}
          </p>
          <p className="truncate text-sm text-ink-muted">{[member.email, member.phone].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="primary">{member.roles.map(roleLabel).join(", ") || "No role"}</Pill>
          {disabled ? <Pill tone="danger">Disabled</Pill> : member.must_change_password ? <Pill tone="attention">Hasn&apos;t logged in yet</Pill> : <Pill tone="success">Active</Pill>}
        </div>
        {canEdit && !isSelf && (
          <div className="flex flex-wrap gap-1">
            {confirm === null && (
              <>
                <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing((v) => !v)}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" icon={KeyRound} onClick={() => setConfirm("reset")}>
                  Reset login
                </Button>
                {member.mfa_enabled && (
                  <Button size="sm" variant="ghost" icon={ShieldOff} onClick={() => setConfirm("mfa")}>
                    Reset two-step
                  </Button>
                )}
                {disabled ? (
                  <Button size="sm" variant="ghost" icon={UserCheck} loading={setStatus.isPending} onClick={() => setStatus.mutate("active")}>
                    Enable
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" icon={UserX} onClick={() => setConfirm("disable")}>
                    Disable
                  </Button>
                )}
              </>
            )}
            {confirm === "disable" && (
              <>
                <span className="self-center text-sm text-ink-muted">They are logged out at once.</span>
                <Button size="sm" variant="danger" loading={setStatus.isPending} onClick={() => setStatus.mutate("disabled")}>
                  Yes, disable
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                  Cancel
                </Button>
              </>
            )}
            {confirm === "mfa" && (
              <>
                <span className="self-center text-sm text-ink-muted">For someone who lost their phone. They log in with just a password, then set it up again.</span>
                <Button size="sm" variant="danger" loading={resetMfa.isPending} onClick={() => resetMfa.mutate()}>
                  Yes, reset
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                  Cancel
                </Button>
              </>
            )}
            {confirm === "reset" && (
              <>
                <span className="self-center text-sm text-ink-muted">Their old password stops working. We email them a new link.</span>
                <Button size="sm" variant="danger" loading={reset.isPending} onClick={() => reset.mutate()}>
                  Yes, reset
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                  Cancel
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
  const me = useMe();
  const staff = useQuery({ queryKey: ["staff"], queryFn: () => api<StaffMember[]>("tenant", "GET", "/api/v1/users") });
  const [login, setLogin] = useState<{ name: string; details: LoginDetails } | null>(null);
  const canManage = me.data?.permissions.includes("user.manage") ?? false;
  const iAmOwner = me.data?.roles.includes("OWNER") ?? false;

  return (
    <PageFrame width="default">
      <PageHeader title="Staff" description="Who can log in to your business, and what they can do." />
      {me.data && !canManage && <Alert tone="info">Only an Owner or Admin can manage staff.</Alert>}
      {canManage && (
        <>
          {login && <LoginCard name={login.name} login={login.details} onClose={() => setLogin(null)} />}
          <div className="mb-4">
            <AddStaff canGrantOwner={iAmOwner} onAdded={(name, details) => setLogin({ name, details })} />
          </div>
          {staff.isPending && <Spinner />}
          {staff.isError && <Alert>{message(staff.error)}</Alert>}
          {staff.data && staff.data.length === 0 && <EmptyState icon={UserCog} title="No staff yet" />}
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
