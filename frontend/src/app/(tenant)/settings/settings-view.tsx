"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";

import { Spinner } from "@/components/atoms/spinner";
import { Alert } from "@/components/molecules/alert";
import { EmptyState } from "@/components/molecules/empty-state";
import { Checkbox, SelectField } from "@/components/molecules/form-fields";
import { PageHeader, Panel } from "@/components/molecules/panel";
import { useMe } from "@/components/tenant-shell";
import { ApiError, api } from "@/lib/api";

import { BusinessDetailsForm } from "./business-details-form";

type BusinessSettings = {
  orders_need_lead: boolean;
  followup_lead_days: number | null;
  followup_payment_days: number | null;
  followup_delivery_days: number | null;
};

type RuleKey = "followup_lead_days" | "followup_payment_days" | "followup_delivery_days";

const DAY_CHOICES = [1, 2, 3, 5, 7, 10, 14, 30];

const RULES: { key: RuleKey; label: string; hint: string; fallback: number }[] = [
  { key: "followup_lead_days", label: "A lead goes quiet", hint: "No reply from the customer for this many days.", fallback: 2 },
  { key: "followup_payment_days", label: "A payment is late", hint: "Money still due this many days after the due date.", fallback: 3 },
  { key: "followup_delivery_days", label: "A delivery is late", hint: "Not delivered this many days after the planned date.", fallback: 1 },
];

/** Business rules an owner or admin can change. */
export function SettingsView() {
  const me = useMe();
  const queryClient = useQueryClient();
  const allowed = me.data?.permissions.includes("settings.manage") ?? false;
  const settings = useQuery({
    queryKey: ["business-settings"],
    queryFn: () => api<BusinessSettings>("tenant", "GET", "/api/v1/settings"),
    enabled: allowed,
  });
  const save = useMutation({
    mutationFn: (patch: Partial<BusinessSettings>) => api<BusinessSettings>("tenant", "PATCH", "/api/v1/settings", patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(["business-settings"], updated);
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  if (me.data && !allowed) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-8 sm:py-8">
        <EmptyState icon={Lock} title="Only the owner or an admin can change settings" />
      </main>
    );
  }
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader title="Settings" description="Your business details and the rules for how your team works." />
      <div className="space-y-6">
      <BusinessDetailsForm />
      {!settings.data ? (
        settings.isError ? <Alert tone="error">Couldn&apos;t load settings. Try again.</Alert> : <Spinner />
      ) : (
        <Panel title="Orders from chats">
          <Checkbox
            label="Chat orders (WhatsApp, Messenger, Instagram) start as a lead"
            hint="Staff mark the chat as a lead, talk to the customer, then convert the lead to an order once it's confirmed. Turn off to allow creating an order straight from a chat. Phone and walk-in orders are not affected."
            checked={settings.data.orders_need_lead}
            disabled={save.isPending}
            onChange={(e) => save.mutate({ orders_need_lead: e.target.checked })}
          />
          {save.isError && (
            <Alert tone="error">{save.error instanceof ApiError ? save.error.message : "Couldn't save. Try again."}</Alert>
          )}
        </Panel>
      )}
      {settings.data && (
        <Panel
          title="Follow-up drafts"
          description="When one of these happens, a drafted message appears under Follow-ups. Your team reads it, edits it if needed and presses Send. Nothing is sent automatically, and never between 9pm and 8am."
        >
          {RULES.map((rule) => {
            const days = settings.data[rule.key];
            return (
              <div key={rule.key} className="space-y-3">
                <Checkbox
                  label={rule.label}
                  hint={rule.hint}
                  checked={days !== null}
                  disabled={save.isPending}
                  onChange={(e) => save.mutate({ [rule.key]: e.target.checked ? rule.fallback : null })}
                />
                {days !== null && (
                  <SelectField
                    label="After how many days"
                    value={days}
                    disabled={save.isPending}
                    onChange={(e) => save.mutate({ [rule.key]: Number(e.target.value) })}
                  >
                    {(DAY_CHOICES.includes(days) ? DAY_CHOICES : [...DAY_CHOICES, days].sort((a, b) => a - b)).map((d) => (
                      <option key={d} value={d}>
                        {d} {d === 1 ? "day" : "days"}
                      </option>
                    ))}
                  </SelectField>
                )}
              </div>
            );
          })}
        </Panel>
      )}
      </div>
    </main>
  );
}
