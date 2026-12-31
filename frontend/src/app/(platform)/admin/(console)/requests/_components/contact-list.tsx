"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Pill } from "@/components/atoms/pill";
import { Alert } from "@/components/molecules/alert";
import { DetailItem } from "@/components/molecules/detail-item";
import { DialogActions } from "@/components/molecules/dialog-actions";
import { SelectField, TextArea } from "@/components/molecules/form-fields";
import { Td, Tr } from "@/components/table";
import { useAdminText } from "@/hooks/use-admin-text";
import { useDates } from "@/hooks/use-dates";
import type { ContactRequestDetail, ContactRequestItem } from "@/lib/platform";

import { RequestDialog, useSaveRequest } from "./request-dialog";
import { RequestTable } from "./request-table";

const STATUSES = ["new", "handled"] as const;

export function ContactList() {
  const t = useTranslations("AdminForms");
  const d = useDates();
  const [openId, setOpenId] = useState<string | null>(null);
  const close = () => setOpenId(null);
  return (
    <>
      <RequestTable<ContactRequestItem, "new" | "handled" | "all">
        path="contact-requests"
        label={t("rq_contact")}
        filters={[
          { key: "new", label: t("rs_new") },
          { key: "handled", label: t("rs_handled") },
          { key: "all", label: t("tab_all") },
        ]}
        columns={[t("rq_colWhen"), t("rq_name"), t("rq_shop"), t("rq_status")]}
        row={(item) => (
          <Tr key={item.id}>
            <Td numeric className="whitespace-nowrap text-sm text-ink-muted">{d.dateTime(item.created_at)}</Td>
            <Td className="max-w-xs font-medium wrap-anywhere text-ink">{item.name}</Td>
            <Td className="max-w-xs text-sm wrap-anywhere text-ink-muted">{item.shop_name ?? "—"}</Td>
            <Td><Pill tone={item.status === "new" ? "attention" : "success"}>{t(`rs_${item.status}`)}</Pill></Td>
            <Td align="right">
              <Button size="sm" variant="secondary" aria-label={t("rq_openOne", { name: item.name })} onClick={() => setOpenId(item.id)}>{t("rq_open")}</Button>
            </Td>
          </Tr>
        )}
      />
      {openId && (
        <RequestDialog<ContactRequestDetail> path="contact-requests" id={openId} title={t("rq_contactOne")} onClose={close}>
          {(detail) => <ContactForm detail={detail} onClose={close} />}
        </RequestDialog>
      )}
    </>
  );
}

function ContactForm({ detail, onClose }: { detail: ContactRequestDetail; onClose: () => void }) {
  const t = useTranslations("AdminForms");
  const d = useDates();
  const { errorText } = useAdminText();
  const [status, setStatus] = useState(detail.status);
  const [note, setNote] = useState(detail.staff_note ?? "");
  const save = useSaveRequest("contact-requests", detail.id, onClose);
  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate({ status, staff_note: note }); }} noValidate>
      {save.isError && <Alert>{errorText(save.error)}</Alert>}
      <dl className="mb-5 grid gap-4 sm:grid-cols-2">
        <DetailItem term={t("rq_name")}>{detail.name}</DetailItem>
        <DetailItem term={t("rq_phone")}><a href={`tel:${detail.phone}`} className="text-primary hover:underline">{detail.phone}</a></DetailItem>
        <DetailItem term={t("rq_shop")}>{detail.shop_name ?? "—"}</DetailItem>
        <DetailItem term={t("rq_email")}>{detail.email ? <a href={`mailto:${detail.email}`} className="text-primary hover:underline">{detail.email}</a> : "—"}</DetailItem>
        <DetailItem term={t("rq_channels")}>{detail.channels.join(", ") || "—"}</DetailItem>
        <DetailItem term={t("rq_language")}>{t(detail.locale === "ne" ? "rq_nepali" : "rq_english")}</DetailItem>
        <div className="sm:col-span-2">
          <DetailItem term={t("rq_message")}><span className="whitespace-pre-wrap">{detail.message}</span></DetailItem>
        </div>
      </dl>
      <SelectField name="status" label={t("rq_status")} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
        {STATUSES.map((s) => <option key={s} value={s}>{t(`rs_${s}`)}</option>)}
      </SelectField>
      <TextArea name="staff_note" label={t("rq_note")} hint={t("rq_noteHint")} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      {detail.handled_at && <p className="mb-4 text-sm text-ink-muted">{t("rq_handledBy", { name: detail.handled_by_name ?? "—", date: d.dateTime(detail.handled_at) })}</p>}
      <DialogActions onClose={onClose} loading={save.isPending} label={t("rq_save")} />
    </form>
  );
}
