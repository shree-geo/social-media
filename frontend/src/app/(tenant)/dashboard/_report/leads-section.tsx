"use client";

import { useTranslations } from "next-intl";

import { Table, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { useLabels } from "@/hooks/use-labels";
import { useReportFormat } from "@/hooks/use-report-format";
import { cx } from "@/lib/cx";
import { type Dashboard } from "@/lib/reports";
import { formatMoney } from "@/lib/sales";

import { BarList } from "./breakdowns";
import { Delta, Panel, Strip, Tile } from "./report-parts";

export function Funnel({ data }: { data: Dashboard }) {
  const t = useTranslations("Reports");
  const fmt = useReportFormat();
  const f = data.funnel;
  const rate = f.conversations ? Math.round((f.converted_conversations / f.conversations) * 100) : 0;
  const steps = [
    { label: t("funnelChats"), value: f.conversations, display: fmt.number(f.conversations) },
    {
      label: t("funnelLeads"),
      value: f.leads,
      display: `${fmt.number(f.leads)} · ${f.conversations ? Math.round((f.leads / f.conversations) * 100) : 0}%`,
    },
    {
      label: t("funnelOrdersChats"),
      value: f.converted_conversations,
      display: `${fmt.number(f.converted_conversations)} · ${rate}%`,
    },
    { label: t("funnelOrders"), value: f.orders, display: fmt.number(f.orders) },
  ];
  if (!f.conversations) return <p className="text-sm text-ink-muted">{t("noChats")}</p>;
  return (
    <div>
      <ol className="grid gap-3">
        {steps.map((s) => (
          <li key={s.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-ink">{s.label}</span>
              <span className="tabular font-medium text-ink">{s.display}</span>
            </div>
            <div className="mt-1 h-3 rounded-full bg-sunken">
              <div className="h-3 rounded-full bg-primary" style={{ width: `${Math.max(2, (s.value / f.conversations) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 border-t border-line pt-3 text-sm text-ink-muted">
        {t("salesFromChats")} <span className="tabular float-right font-semibold text-ink">{formatMoney(f.sales, data.currency)}</span>
      </p>
    </div>
  );
}

/* Leads ------------------------------------------------------------------------------------- */

export function LeadsSection({ data, against }: { data: Dashboard; against: string }) {
  const t = useTranslations("Reports");
  const labels = useLabels();
  const fmt = useReportFormat();
  const l = data.leads;
  const reasons = Object.entries(l.lost_reasons);
  return (
    <section className="grid min-w-0 gap-4" aria-labelledby="leads-heading">
      <h2 id="leads-heading" className="font-semibold text-ink">
        {t("leadsHeading")}
      </h2>
      <Strip columns="sm:grid-cols-4">
        <Tile label={t("newLeads")} value={fmt.number(data.totals.new_leads)} href="/leads">
          <Delta current={data.totals.new_leads} previous={data.previous.new_leads} against={against} />
        </Tile>
        <Tile label={t("winRate")} value={l.win_rate === null ? "–" : `${Math.round(l.win_rate * 100)}%`} href="/leads">
          <p className="mt-1 text-xs text-ink-muted">
            {t("wonLost", { won: l.won, lost: l.lost })}
          </p>
        </Tile>
        <Tile label={t("valueWon")} value={fmt.money(l.won_value, data.currency)}>
          <p className="mt-1 text-xs text-ink-muted">{t("valueWonHint")}</p>
        </Tile>
        <Tile label={t("openLeads")} value={fmt.number(l.open_now)} href="/leads">
          <p className="mt-1 text-xs text-ink-muted">
            {l.avg_days_to_win === null
              ? t("rightNow")
              : t("rightNowWin", {
                  time: l.avg_days_to_win < 1 ? t("underADay") : t("daysCount", { count: l.avg_days_to_win }),
                })}
          </p>
        </Tile>
      </Strip>
      <div className="grid min-w-0 gap-6 lg:grid-cols-[3fr_2fr]">
        <Panel title={t("teamTitle")} description={t("teamDesc")}>
          {l.staff.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("noLeadsYet")}</p>
          ) : (
            <div className="overflow-x-auto">
              <Table variant="plain" minWidth={480}>
                <Thead>
                  <Tr>
                    <Th className="pb-2">{t("colPerson")}</Th>
                    <Th align="right" className="pb-2">{t("colOpen")}</Th>
                    <Th align="right" className="pb-2">{t("colWon")}</Th>
                    <Th align="right" className="pb-2">{t("colLost")}</Th>
                    <Th align="right" className="pb-2">{t("colWinRate")}</Th>
                    <Th align="right" className="pb-2">{t("colValueWon")}</Th>
                    <Th align="right" className="pb-2">{t("colOverdue")}</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {l.staff.map((s) => {
                    const closed = s.won + s.lost;
                    return (
                      <Tr key={s.user_id ?? "none"}>
                        <Td className={cx("py-2.5 font-medium", s.user_id ? "text-ink" : "text-ink-muted")}>{s.full_name}</Td>
                        <Td align="right" className="py-2.5 text-ink">{s.open}</Td>
                        <Td align="right" className="py-2.5 text-ink">{s.won}</Td>
                        <Td align="right" className="py-2.5 text-ink">{s.lost}</Td>
                        <Td align="right" className="py-2.5 text-ink">{closed ? `${Math.round((s.won / closed) * 100)}%` : "–"}</Td>
                        <Td align="right" className="py-2.5 text-ink">{fmt.money(s.won_value, data.currency)}</Td>
                        <Td className={cx("py-2.5 text-right", s.overdue_followups ? "font-semibold text-danger" : "text-ink-muted")}>
                          {s.overdue_followups || "–"}
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </div>
          )}
        </Panel>
        <Panel title={t("lostTitle")} description={t("lostDesc")}>
          <BarList
            empty={t("noLost")}
            rows={reasons
              .sort((a, b) => b[1] - a[1])
              .map(([reason, n]) => ({ key: reason, label: labels.lostReason(reason), value: n, display: String(n) }))}
          />
        </Panel>
      </div>
    </section>
  );
}

/* The report ---------------------------------------------------------------------------- */
