"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Table, Tbody, Td, Th, Thead, Tr } from "@/components/table";
import { useReportFormat } from "@/hooks/use-report-format";
import { cx } from "@/lib/cx";
import { bucketLabel, isCurrent, niceMax } from "@/lib/report-format";
import { type Dashboard } from "@/lib/reports";
import { formatMoney } from "@/lib/sales";

export function SalesChart({ data, height = 220 }: { data: Dashboard; height?: number }) {
  const t = useTranslations("Reports");
  const fmt = useReportFormat();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0); // measured before drawing, so the chart never widens its panel
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const points = data.series.map((p) => ({ ...p, value: Number(p.sales) }));
  const top = niceMax(Math.max(...points.map((p) => p.value), 0));
  const pad = { top: 12, right: 8, bottom: 26, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const band = plotW / points.length;
  const barW = Math.min(24, Math.max(2, band - 2)); // 2px surface gap between touching bars
  const every = Math.ceil(points.length / Math.max(2, Math.floor(plotW / 64)));
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  const ticks = [0, top / 2, top];
  const active = hover === null ? null : points[hover];

  return (
    <div ref={box} className="relative w-full min-w-0" style={{ height }} onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={t("chartLabel")} className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} className="stroke-line" strokeWidth={1} />
              <text x={pad.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="fill-ink-subtle text-2xs tabular-nums">
                {tick === 0 ? "0" : fmt.money(tick, data.currency)}
              </text>
            </g>
          ))}
          {points.map((p, i) => {
            const x = pad.left + i * band + (band - barW) / 2;
            const h = Math.max(0, y(0) - y(p.value));
            const r = Math.min(4, barW / 2, h);
            return (
              <g key={p.start}>
                {h > 0 && (
                  <path
                    d={`M${x},${y(0)} V${y(0) - h + r} Q${x},${y(0) - h} ${x + r},${y(0) - h} H${x + barW - r} Q${x + barW},${y(0) - h} ${x + barW},${y(0) - h + r} V${y(0)} Z`}
                    className={cx(
                      "transition-opacity",
                      i === points.length - 1 && data.window.bucket !== "week" && isCurrent(data) ? "fill-attention" : "fill-primary",
                      hover !== null && hover !== i && "opacity-40",
                    )}
                  />
                )}
                {i % every === 0 && (
                  <text x={pad.left + i * band + band / 2} y={height - 8} textAnchor="middle" className="fill-ink-subtle text-2xs">
                    {bucketLabel(p.start, data.window.bucket, false, fmt.chart)}
                  </text>
                )}
                {/* Hit target: the whole column, bigger than the bar. */}
                <rect x={pad.left + i * band} y={pad.top} width={band} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
      )}
      {active && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 rounded-control border border-line bg-surface px-3 py-2 text-sm shadow-lg"
          style={{
            left: Math.min(Math.max(pad.left + hover * band + band / 2 - 80, 0), width - 160),
            width: 160,
          }}
        >
          <p className="text-xs text-ink-muted">{bucketLabel(active.start, data.window.bucket, true, fmt.chart)}</p>
          <p className="tabular font-semibold text-ink">{formatMoney(active.sales, data.currency)}</p>
          <p className="text-xs text-ink-muted">
            {t("orderCount", { count: active.orders })}
          </p>
        </div>
      )}
    </div>
  );
}

export function SalesTable({ data }: { data: Dashboard }) {
  const t = useTranslations("Reports");
  const fmt = useReportFormat();
  return (
    <div className="max-h-64 overflow-auto">
      <Table variant="plain">
        <Thead sticky>
          <Tr>
            <Th className="py-1.5">
              {data.window.bucket === "hour" ? t("tableHour") : data.window.bucket === "week" ? t("tableWeek") : t("tableDay")}
            </Th>
            <Th align="right" className="py-1.5">{t("colOrders")}</Th>
            <Th align="right" className="py-1.5">{t("colSales")}</Th>
          </Tr>
        </Thead>
        <Tbody>
          {data.series.map((p) => (
            <Tr key={p.start}>
              <Td className="py-1.5 text-ink">{bucketLabel(p.start, data.window.bucket, true, fmt.chart)}</Td>
              <Td align="right" className="py-1.5 text-ink">{p.orders}</Td>
              <Td align="right" className="py-1.5 text-ink">{formatMoney(p.sales, data.currency)}</Td>
            </Tr>
          ))}
        </Tbody>
      </Table>
    </div>
  );
}
