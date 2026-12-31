"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Pill, type PillTone } from "@/components/atoms/pill";
import { Alert } from "@/components/molecules/alert";
import { DetailItem } from "@/components/molecules/detail-item";
import { DialogActions } from "@/components/molecules/dialog-actions";
import { SelectField, TextArea } from "@/components/molecules/form-fields";
import { Td, Tr } from "@/components/table";
import { useAdminText } from "@/hooks/use-admin-text";
import { useDates } from "@/hooks/use-dates";
import type { DeletionRequestDetail, DeletionRequestItem } from "@/lib/platform";

import { RequestDialog, useSaveRequest } from "./request-dialog";
import { RequestTable } from "./request-table";

const TONE: Record<DeletionRequestItem["status"], PillTone> = { received: "attention", working: "primary", done: "success", refused: "danger" };
const STATUSES = ["received", "working", "done", "refused"] as const;

export function DeletionList() {
  const t = useTranslations("AdminForms");
  const d = useDates();
  const [openId, setOpenId] = useState<string | null>(null);
  const close = () => setOpenId(null);
  return (
    <>
      <RequestTable<DeletionRequestItem, "open" | "closed" | "all">
        path="deletion-requests"
        label={t("rq_deletion")}
        filters={[
          { key: "open", label: t("rq_fOpen") },
          { key: "closed", label: t("rq_fClosed") },
          { key: "all", label: t("tab_all") },
        ]}
        columns={[t("rq_colWhen"), t("rq_code"), t("rq_from"), t("rq_shop"), t("rq_status")]}
        row={(item) => (
          <Tr key={item.id}>
            <Td numeric className="whitespace-nowrap text-sm text-ink-muted">{d.dateTime(item.created_at)}</Td>
            <Td className="font-medium whitespace-nowrap text-ink">{item.code}</Td>
            <Td className="text-sm text-ink-muted">{t(item.source === "meta" ? "rw_meta" : `rw_${item.who ?? "unknown"}`)}</Td>
            <Td className="max-w-xs text-sm wrap-anywhere text-ink-muted">{item.shop_name ?? "—"}</Td>
            <Td><Pill tone={TONE[item.status]}>{t(`rs_${item.status}`)}</Pill></Td>
            <Td align="right">
              <Button size="sm" variant="secondary" aria-label={t("rq_openOne", { name: item.code })} onClick={() => setOpenId(item.id)}>{t("rq_open")}</Button>
            </Td>
          </Tr>
        )}
      />
      {openId && (
        <RequestDialog<DeletionRequestDetail> path="deletion-requests" id={openId} title={t("rq_deletionOne")} onClose={close}>
          {(detail) => <DeletionDetail detail={detail} onClose={close} />}
        </RequestDialog>
      )}
    </>
  );
}

function DeletionDetail({ detail, onClose }: { detail: DeletionRequestDetail; onClose: () => void }) {
  const t = useTranslations("AdminForms");
  const d = useDates();
  const fromMeta = detail.source === "meta";
  const finished = fromMeta || detail.details_cleared_at !== null;
  return (
    <>
      {finished && <Alert tone="info">{t(fromMeta ? "rq_metaNote" : "rq_clearedNote")}</Alert>}
      <dl className="mb-5 grid gap-4 sm:grid-cols-2">
        <DetailItem term={t("rq_code")}>{detail.code}</DetailItem>
        <DetailItem term={t("rq_from")}>{t(fromMeta ? "rw_meta" : `rw_${detail.who ?? "unknown"}`)}</DetailItem>
        {!finished && (
          <>
            <DetailItem term={t("rq_identifier")}>{detail.identifier}</DetailItem>
            <DetailItem term={t("rq_reach")}>{detail.contact}</DetailItem>
            <DetailItem term={t("rq_shop")}>{detail.shop_name ?? "—"}</DetailItem>
            <DetailItem term={t("rq_language")}>{t(detail.locale === "ne" ? "rq_nepali" : "rq_english")}</DetailItem>
          </>
        )}
        {finished && <DetailItem term={t("rq_status")}>{t(`rs_${detail.status}`)}</DetailItem>}
        {detail.closed_at && <DetailItem term={t("rq_closed")}>{d.dateTime(detail.closed_at)}</DetailItem>}
        {detail.handled_by_name && <DetailItem term={t("rq_lastBy")}>{detail.handled_by_name}</DetailItem>}
      </dl>
      {!finished && <DeletionForm detail={detail} onClose={onClose} />}
    </>
  );
}

function DeletionForm({ detail, onClose }: { detail: DeletionRequestDetail; onClose: () => void }) {
  const t = useTranslations("AdminForms");
  const { errorText } = useAdminText();
  const [status, setStatus] = useState(detail.status);
  const [note, setNote] = useState(detail.staff_note ?? "");
  const [tried, setTried] = useState(false);
  const save = useSaveRequest("deletion-requests", detail.id, onClose);
  const needsReason = status === "refused" && note.trim() === "";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!needsReason) save.mutate({ status, staff_note: note });
      }}
      noValidate
    >
      {save.isError && <Alert>{errorText(save.error)}</Alert>}
      <SelectField name="status" label={t("rq_status")} hint={t("rq_statusHint")} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
        {STATUSES.map((s) => <option key={s} value={s}>{t(`rs_${s}`)}</option>)}
      </SelectField>
      <TextArea
        name="staff_note"
        label={t("rq_note")}
        hint={t("rq_noteHint")}
        error={tried && needsReason ? t("rq_reasonError") : undefined}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <DialogActions onClose={onClose} loading={save.isPending} label={t("rq_save")} />
    </form>
  );
}
