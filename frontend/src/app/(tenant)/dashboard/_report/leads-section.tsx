"use client";

import { Table, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { cx } from "@/lib/cx";
import { LOST_REASON_LABEL } from "@/lib/leads";
import { compactMoney, compactNumber, type Dashboard } from "@/lib/reports";
import { formatMoney } from "@/lib/sales";

import { BarList } from "./breakdowns";
import { Delta, Panel, Strip, Tile } from "./report-parts";

export function Funnel({ data }: { data: Dashboard }) {
  const f = data.funnel;
  const rate = f.conversations ? Math.round((f.converted_conversations / f.conversations) * 100) : 0;
  const steps = [
    { label: "Chats with customers", value: f.conversations, display: compactNumber(f.conversations) },
    {
      label: "Chats that became leads",
      value: f.leads,
      display: `${compactNumber(f.leads)} · ${f.conversations ? Math.round((f.leads / f.conversations) * 100) : 0}%`,
    },
    {
      label: "Chats that became orders",
      value: f.converted_conversations,
      display: `${compactNumber(f.converted_conversations)} · ${rate}%`,
    },
    { label: "Orders from chats", value: f.orders, display: compactNumber(f.orders) },
  ];
  if (!f.conversations) return <p className="text-sm text-ink-muted">No customer chats in this period yet.</p>;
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
        Sales from chats <span className="tabular float-right font-semibold text-ink">{formatMoney(f.sales, data.currency)}</span>
      </p>
    </div>
  );
}

/* Leads ------------------------------------------------------------------------------------- */

export function LeadsSection({ data, against }: { data: Dashboard; against: string }) {
  const l = data.leads;
  const reasons = Object.entries(l.lost_reasons);
  return (
    <section className="grid min-w-0 gap-4" aria-labelledby="leads-heading">
      <h2 id="leads-heading" className="font-semibold text-ink">
        Leads
      </h2>
      <Strip columns="sm:grid-cols-4">
        <Tile label="New leads" value={compactNumber(data.totals.new_leads)} href="/leads">
          <Delta current={data.totals.new_leads} previous={data.previous.new_leads} against={against} />
        </Tile>
        <Tile label="Win rate" value={l.win_rate === null ? "–" : `${Math.round(l.win_rate * 100)}%`} href="/leads">
          <p className="mt-1 text-xs text-ink-muted">
            {l.won} won, {l.lost} lost in this period
          </p>
        </Tile>
        <Tile label="Value won" value={compactMoney(l.won_value, data.currency)}>
          <p className="mt-1 text-xs text-ink-muted">Confirmed orders that came from leads</p>
        </Tile>
        <Tile label="Open leads" value={compactNumber(l.open_now)} href="/leads">
          <p className="mt-1 text-xs text-ink-muted">
            {l.avg_days_to_win === null
              ? "Right now"
              : `Right now. A win takes ${l.avg_days_to_win < 1 ? "under a day" : `${l.avg_days_to_win} days`} on average`}
          </p>
        </Tile>
      </Strip>
      <div className="grid min-w-0 gap-6 lg:grid-cols-[3fr_2fr]">
        <Panel title="Team" description="Leads each person looks after">
          {l.staff.length === 0 ? (
            <p className="text-sm text-ink-muted">No leads yet. Create one from a chat with “Create lead”.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table variant="plain" minWidth={480}>
                <Thead>
                  <Tr>
                    <Th className="pb-2">Person</Th>
                    <Th align="right" className="pb-2">Open</Th>
                    <Th align="right" className="pb-2">Won</Th>
                    <Th align="right" className="pb-2">Lost</Th>
                    <Th align="right" className="pb-2">Win rate</Th>
                    <Th align="right" className="pb-2">Value won</Th>
                    <Th align="right" className="pb-2">Overdue</Th>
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
                        <Td align="right" className="py-2.5 text-ink">{compactMoney(s.won_value, data.currency)}</Td>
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
        <Panel title="Why leads were lost" description="Leads marked lost in this period">
          <BarList
            empty="No lost leads in this period."
            rows={reasons
              .sort((a, b) => b[1] - a[1])
              .map(([reason, n]) => ({ key: reason, label: LOST_REASON_LABEL[reason] ?? reason, value: n, display: String(n) }))}
          />
        </Panel>
      </div>
    </section>
  );
}

/* The report ---------------------------------------------------------------------------- */
