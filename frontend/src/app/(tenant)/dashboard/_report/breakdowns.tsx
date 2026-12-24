"use client";

import { useTranslations } from "next-intl";

import { Table, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { useLabels } from "@/hooks/use-labels";
import { useReportFormat } from "@/hooks/use-report-format";
import { cx } from "@/lib/cx";
import { type Dashboard } from "@/lib/reports";

export function BarList({
  rows,
  empty,
}: {
  rows: { key: string; label: string; value: number; display: string; detail?: string }[];
  empty: string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  if (!rows.length || max === 0) return <p className="text-sm text-ink-muted">{empty}</p>;
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-ink">{r.label}</span>
            <span className="tabular font-medium text-ink">{r.display}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-sunken">
            <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
          </div>
          {r.detail && <p className="mt-0.5 text-xs text-ink-subtle">{r.detail}</p>}
        </li>
      ))}
    </ul>
  );
}

export function Channels({ data }: { data: Dashboard }) {
  const t = useTranslations("Reports");
  const labels = useLabels();
  const fmt = useReportFormat();
  if (!data.channels.length) return <p className="text-sm text-ink-muted">{t("noMessagesOrSales")}</p>;
  const max = Math.max(...data.channels.map((c) => Number(c.sales)), 0);
  return (
    <div>
      <Table variant="plain">
        <Thead>
          <Tr>
            <Th className="pb-2">{t("colChannel")}</Th>
            <Th align="right" className="pb-2">{t("colMessages")}</Th>
            <Th align="right" hideBelow="sm" className="pb-2">{t("colChats")}</Th>
            <Th align="right" className="pb-2">{t("colLeads")}</Th>
            <Th align="right" className="pb-2">{t("colOrders")}</Th>
            <Th className="pb-2 pl-3 sm:pl-4">{t("colSales")}</Th>
          </Tr>
        </Thead>
        <Tbody>
          {data.channels.map((c) => (
            <Tr key={c.channel}>
              <Td className="py-2.5 font-medium text-ink">{labels.channel(c.channel)}</Td>
              <Td align="right" className="py-2.5 text-ink">{c.messages_in ? fmt.number(c.messages_in) : "–"}</Td>
              <Td align="right" hideBelow="sm" className="py-2.5 text-ink">{c.conversations || "–"}</Td>
              <Td align="right" className="py-2.5 text-ink">{c.leads || "–"}</Td>
              <Td align="right" className="py-2.5 text-ink">{c.orders}</Td>
              <Td className="w-2/5 py-2.5 pl-3 sm:pl-4">
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-sunken">
                    {Number(c.sales) > 0 && (
                      <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(2, (Number(c.sales) / max) * 100)}%` }} />
                    )}
                  </div>
                  <span className="w-16 shrink-0 text-right text-ink sm:w-20">{fmt.money(c.sales, data.currency)}</span>
                </div>
              </Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
    </div>
  );
}

/** How quickly the team answers on each chat channel, and who is still waiting. */
export function ReplySpeed({ data }: { data: Dashboard }) {
  const t = useTranslations("Reports");
  const labels = useLabels();
  const fmt = useReportFormat();
  const rows = data.channels.filter((c) => c.turns > 0 || c.messages_out > 0 || c.failed_out > 0);
  if (!rows.length) return <p className="text-sm text-ink-muted">{t("noCustomerMessages")}</p>;
  const templates = rows.reduce((n, c) => n + c.templates_sent, 0);
  return (
    <div>
      <Table variant="plain">
        <Thead>
          <Tr>
            <Th className="pb-2">{t("colChannel")}</Th>
            <Th align="right" className="pb-2" title={t("titleFirstReply")}>
              {t("colFirstReply")}
            </Th>
            <Th align="right" className="pb-2" title={t("titleIn1Hour")}>
              {t("colIn1Hour")}
            </Th>
            <Th align="right" className="pb-2" title={t("titleWaiting")}>
              {t("colWaiting")}
            </Th>
            <Th align="right" hideBelow="sm" className="pb-2">{t("colNewChats")}</Th>
            <Th align="right" hideBelow="sm" className="pb-2" title={t("titleChatOrder")}>
              {t("colChatOrder")}
            </Th>
          </Tr>
        </Thead>
        <Tbody>
          {rows.map((c) => {
            const waiting = c.turns - c.answered;
            const withinHour = c.turns ? Math.round((c.answered_within_hour / c.turns) * 100) : null;
            const conversion = c.conversations ? Math.round((c.orders / c.conversations) * 100) : null;
            return (
              <Tr key={c.channel}>
                <Td className="py-2.5 font-medium text-ink">
                  {labels.channel(c.channel)}
                  {c.failed_out > 0 && (
                    <span className="block text-xs font-normal text-danger">
                      {t("notSent", { count: c.failed_out })}
                    </span>
                  )}
                </Td>
                <Td align="right" className="py-2.5 text-ink">{fmt.replyTime(c.median_first_reply_seconds)}</Td>
                <Td align="right" className="py-2.5 text-ink">{withinHour === null ? "–" : `${withinHour}%`}</Td>
                <Td className={cx("py-2.5 text-right", waiting > 0 ? "font-semibold text-attention-ink" : "text-ink")}>
                  {c.turns ? waiting : "–"}
                </Td>
                <Td align="right" hideBelow="sm" className="py-2.5 text-ink">{c.new_chats || "–"}</Td>
                <Td align="right" hideBelow="sm" className="py-2.5 text-ink">{conversion === null ? "–" : `${conversion}%`}</Td>
              </Tr>
            );
          })}
        </Tbody>
      </Table>
      <p className="mt-3 text-xs text-ink-subtle">
        {t("replyNote")}
        {templates > 0 && ` ${t("templates", { count: templates })}`}
      </p>
    </div>
  );
}
