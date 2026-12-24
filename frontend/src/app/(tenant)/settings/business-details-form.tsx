"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Spinner } from "@/components/atoms/spinner";
import { Alert } from "@/components/molecules/alert";
import { Checkbox, Field } from "@/components/molecules/form-fields";
import { Panel } from "@/components/molecules/panel";
import { useToast } from "@/components/toast";
import { ApiError, api } from "@/lib/api";
import type { BusinessDetails } from "@/lib/business";

const KEY = ["business-details"];

type Form = Record<Exclude<keyof BusinessDetails, "complete" | "vat_registered">, string> & { vat_registered: boolean };

const toForm = (d: BusinessDetails): Form => ({
  business_name: d.business_name,
  legal_name: d.legal_name ?? "",
  phone: d.phone ?? "",
  email: d.email ?? "",
  tax_number: d.tax_number ?? "",
  vat_registered: d.vat_registered,
  street: d.street ?? "",
  city: d.city ?? "",
  invoice_footer: d.invoice_footer ?? "",
});

function FormBody({ initial }: { initial: BusinessDetails }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Form>(toForm(initial));
  const toast = useToast();
  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
  };
  const save = useMutation({
    mutationFn: () => api<BusinessDetails>("tenant", "PATCH", "/api/v1/settings/business", form),
    onSuccess: (updated) => {
      queryClient.setQueryData(KEY, updated);
      setForm(toForm(updated));
      toast({ title: "Saved", description: "New invoices will use these details; invoices already issued keep theirs." });
    },
  });
  const error = save.error instanceof ApiError ? save.error.message : save.isError ? "Couldn't save. Try again." : null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business name" value={form.business_name} onChange={(e) => set("business_name", e.target.value)} required />
        <Field
          label="Registered (legal) name"
          hint="Shown under the business name on invoices"
          value={form.legal_name}
          onChange={(e) => set("legal_name", e.target.value)}
        />
        <Field label="PAN / VAT number" inputMode="numeric" value={form.tax_number} onChange={(e) => set("tax_number", e.target.value)} />
        <div className="self-end pb-2">
          <Checkbox
            label="We are VAT registered"
            hint="Invoices are titled Tax Invoice"
            checked={form.vat_registered}
            onChange={(e) => set("vat_registered", e.target.checked)}
          />
        </div>
        <Field label="Street / area" value={form.street} onChange={(e) => set("street", e.target.value)} />
        <Field label="City" value={form.city} onChange={(e) => set("city", e.target.value)} />
        <Field label="Phone" type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
        <Field label="Email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
      </div>
      <Field
        label="Invoice footer"
        hint="A line printed at the bottom of every invoice, e.g. bank details or a thank-you"
        value={form.invoice_footer}
        onChange={(e) => set("invoice_footer", e.target.value)}
      />
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="submit" loading={save.isPending}>
        Save details
      </Button>
    </form>
  );
}

/** Name, PAN/VAT and address that appear on invoices. */
export function BusinessDetailsForm() {
  const details = useQuery({
    queryKey: KEY,
    queryFn: () => api<BusinessDetails>("tenant", "GET", "/api/v1/settings/business"),
  });
  return (
    <Panel title="Business details" description="Printed on every new invoice.">
      {details.data ? (
        <FormBody initial={details.data} />
      ) : details.isError ? (
        <Alert tone="error">Couldn&apos;t load your details. Try again.</Alert>
      ) : (
        <Spinner />
      )}
    </Panel>
  );
}
