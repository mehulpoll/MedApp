"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Table2, BarChart3 } from "lucide-react";
import { cx, fmt } from "./ui";

export const TEAL = "var(--primary)";
/** Categorical slots in fixed order (validated default palette). */
export const SLOT = ["#257de0", "#f47230", "#00b894"];

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const niceMax = (v: number) => {
  if (v <= 0) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = [1, 1.2, 1.6, 2, 2.4, 3.2, 4, 6, 8, 10].find((s) => s * p >= v)!; // all split cleanly into 4 ticks
  return m * p;
};
const short = (n: number) => (n >= 100000 ? `${+(n / 100000).toFixed(2)}L` : n >= 1000 ? `${+(n / 1000).toFixed(2)}k` : String(+n.toFixed(1)));
export const dayLabel = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Card with a chart/table switch, so every chart has a readable table view. */
export function ChartCard({ title, sub, table, legend, action, children, className }: {
  title: string; sub?: string; table?: { head: string[]; rows: (string | number)[][] }; legend?: { name: string; color: string }[];
  action?: ReactNode; children: ReactNode; className?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={cx("rounded-2xl border border-line bg-surface p-5", className)}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div><h2 className="text-[15px] font-semibold">{title}</h2>{sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}</div>
        <div className="flex items-center gap-2">
          {action}
          {table && (
            <button onClick={() => setAsTable(!asTable)} className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:bg-bg" aria-label={asTable ? "Show chart" : "Show as table"} title={asTable ? "Show chart" : "Show as table"}>
              {asTable ? <BarChart3 className="size-4" /> : <Table2 className="size-4" />}
            </button>
          )}
        </div>
      </header>
      {legend && !asTable && (
        <ul className="mb-3 flex flex-wrap gap-4 text-xs text-muted">
          {legend.map((l) => <li key={l.name} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: l.color }} />{l.name}</li>)}
        </ul>
      )}
      {asTable && table ? (
        <div className="max-h-80 overflow-auto rounded-xl border border-line">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-bg text-left text-muted"><tr>{table.head.map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i} className="border-t border-line">{r.map((c, j) => <td key={j} className={cx("px-3 py-1.5", j > 0 && "tabular-nums")}>{typeof c === "number" ? fmt(c) : c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : children}
    </section>
  );
}

function Tip({ x, y, w, children }: { x: number; y: number; w: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 70), w - 70);
  return (
    <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg" style={{ left, top: y - 8 }}>
      {children}
    </div>
  );
}

const PAD = { l: 40, r: 12, t: 12, b: 26 };

function Axis({ w, h, max, labels }: { w: number; h: number; max: number; labels: { x: number; text: string }[] }) {
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <g className="text-[11px]" fill="var(--text-muted)">
      {ticks.map((t) => {
        const y = PAD.t + (h - PAD.t - PAD.b) * (1 - t);
        return <g key={t}><line x1={PAD.l} x2={w - PAD.r} y1={y} y2={y} stroke="var(--border)" strokeDasharray={t ? "3 3" : undefined} /><text x={PAD.l - 6} y={y + 4} textAnchor="end">{short(max * t)}</text></g>;
      })}
      {labels.map((l, i) => <text key={i} x={l.x} y={h - 6} textAnchor="middle">{l.text}</text>)}
    </g>
  );
}

const pickLabels = (n: number, w: number) => { const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 70)))); return (i: number) => i % every === 0; };

/** Single-series line with a soft area and a crosshair tooltip. */
export function LineChart({ data, height = 240, name, format = fmt }: { data: { label: string; value: number }[]; height?: number; name: string; format?: (n: number) => string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  if (!data.length) return null;
  const max = niceMax(Math.max(...data.map((d) => d.value)));
  const iw = w - PAD.l - PAD.r, ih = height - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (data.length === 1 ? iw / 2 : (iw * i) / (data.length - 1));
  const y = (v: number) => PAD.t + ih * (1 - v / max);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d.value)}`).join("");
  const show = pickLabels(data.length, iw);
  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={height} role="img" aria-label={`${name} over time`}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left - PAD.l) / iw) * (data.length - 1)); setHover(Math.max(0, Math.min(data.length - 1, i))); }}>
        <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0d9488" stopOpacity="0.18" /><stop offset="1" stopColor="#0d9488" stopOpacity="0" /></linearGradient></defs>
        <Axis w={w} h={height} max={max} labels={data.map((d, i) => ({ x: x(i), text: d.label })).filter((_, i) => show(i))} />
        <path d={`${line}L${x(data.length - 1)},${PAD.t + ih}L${x(0)},${PAD.t + ih}Z`} fill="url(#area)" />
        <path d={line} fill="none" stroke={TEAL} strokeWidth={2} strokeLinejoin="round" />
        {hover !== null && <>
          <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--text-muted)" strokeDasharray="3 3" />
          <circle cx={x(hover)} cy={y(data[hover].value)} r={5} fill={TEAL} stroke="var(--surface)" strokeWidth={2} />
        </>}
      </svg>
      {hover !== null && <Tip x={x(hover)} y={y(data[hover].value)} w={w}><b>{format(data[hover].value)}</b> {name} · {data[hover].label}</Tip>}
    </div>
  );
}

/** Columns; one series (teal) or stacked series with a fixed slot order. */
export function Columns({ data, series, height = 220 }: {
  data: { label: string; values: number[] }[]; series: { name: string; color: string }[]; height?: number;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  if (!data.length) return null;
  const max = niceMax(Math.max(...data.map((d) => d.values.reduce((a, b) => a + b, 0))));
  const iw = w - PAD.l - PAD.r, ih = height - PAD.t - PAD.b;
  const slot = iw / data.length, bw = Math.max(3, Math.min(28, slot - 4));
  const show = pickLabels(data.length, iw);
  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
      <svg width={w} height={height} role="img" aria-label="Column chart">
        <Axis w={w} h={height} max={max} labels={data.map((d, i) => ({ x: PAD.l + slot * (i + 0.5), text: d.label })).filter((_, i) => show(i))} />
        {data.map((d, i) => {
          let acc = 0;
          const cx0 = PAD.l + slot * i + (slot - bw) / 2;
          return (
            <g key={i} opacity={hover === null || hover === i ? 1 : 0.55}>
              {d.values.map((v, s) => {
                const h0 = (ih * acc) / max; acc += v;
                const hh = (ih * v) / max;
                if (hh <= 0) return null;
                const top = s === d.values.length - 1 || d.values.slice(s + 1).every((n) => !n);
                const yb = PAD.t + ih - h0, gap = s > 0 ? 2 : 0, hgt = Math.max(0, hh - gap), yt = yb - gap - hgt;
                const r = top ? Math.min(4, bw / 2, hgt) : 0;
                return <path key={s} fill={series[s].color} d={`M${cx0},${yb - gap}V${yt + r}Q${cx0},${yt} ${cx0 + r},${yt}H${cx0 + bw - r}Q${cx0 + bw},${yt} ${cx0 + bw},${yt + r}V${yb - gap}Z`} />;
              })}
              <rect x={PAD.l + slot * i} y={PAD.t} width={slot} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} />
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <Tip x={PAD.l + slot * (hover + 0.5)} y={PAD.t + ih - (ih * data[hover].values.reduce((a, b) => a + b, 0)) / max} w={w}>
          <span className="font-semibold">{data[hover].label}</span>
          {series.map((s, i) => <span key={s.name} className="ml-2 inline-flex items-center gap-1"><span className="size-2 rounded-sm" style={{ background: s.color }} />{s.name} {fmt(data[hover].values[i])}</span>)}
        </Tip>
      )}
    </div>
  );
}

/** Horizontal bars with labels and values; one hue. */
export function BarList({ rows, format, total }: { rows: { label: string; value: number; note?: string }[]; format?: (n: number) => string; total?: number }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const f = format ?? fmt;
  if (!rows.length) return null;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="group" title={`${r.label}: ${f(r.value)}${total ? ` (${Math.round((r.value / total) * 100)}%)` : ""}`}>
          <div className="mb-1 flex justify-between gap-3 text-[13px]"><span>{r.label}</span><span className="tabular-nums text-muted">{f(r.value)}{total ? ` · ${Math.round((r.value / total) * 100)}%` : ""}{r.note ? ` ${r.note}` : ""}</span></div>
          <div className="h-2 rounded-full bg-bg"><div className="h-2 rounded-full bg-primary transition-[filter] group-hover:brightness-90" style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Funnel: each step as a bar sized against the first; shows conversion from the previous step. */
export function Funnel({ steps, k }: { steps: { step: string; n: number }[]; k: (n: number) => string }) {
  const first = Math.max(1, steps[0]?.n ?? 1);
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1].n : s.n;
        const conv = prev ? Math.round((s.n / prev) * 100) : 0;
        const weak = i > 0 && conv < 60;
        return (
          <li key={s.step} className="grid grid-cols-[180px_1fr_110px] items-center gap-3 text-[13px]" title={`${s.step}: ${fmt(s.n)}`}>
            <span className="flex items-center gap-2"><span className="grid size-5 place-items-center rounded-full bg-bg text-[11px] font-semibold text-muted">{i + 1}</span>{s.step}</span>
            <div className="h-7 rounded-lg bg-bg"><div className="flex h-7 items-center rounded-lg bg-primary px-2 text-xs font-semibold text-white" style={{ width: `${Math.max(3, (s.n / first) * 100)}%` }}>{(s.n / first) * 100 > 12 ? k(s.n) : ""}</div></div>
            <span className="text-right tabular-nums text-muted">{(s.n / first) * 100 <= 12 && <b className="mr-2 text-ink">{k(s.n)}</b>}{i ? <span className={weak ? "font-semibold text-sos" : ""}>{conv}% of prev</span> : "start"}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Retention cohort table: one sequential hue, light to dark. */
export function CohortTable({ rows }: { rows: { week: string; size: number; weeks: number[] }[] }) {
  const cols = Math.max(0, ...rows.map((r) => r.weeks.length));
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-[3px] text-[12px]">
        <thead className="text-muted"><tr><th className="text-left font-semibold">Cohort (week of)</th><th className="text-right font-semibold">Users</th>{Array.from({ length: cols }, (_, i) => <th key={i} className="font-semibold">W{i}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.week}>
              <td className="whitespace-nowrap pr-2">{dayLabel(r.week)}</td>
              <td className="pr-2 text-right tabular-nums">{fmt(r.size)}</td>
              {Array.from({ length: cols }, (_, i) => {
                const v = r.weeks[i];
                if (v === undefined) return <td key={i} />;
                const p = r.size ? Math.round((v / r.size) * 100) : 0;
                return <td key={i} title={`${fmt(v)} of ${fmt(r.size)} active in week ${i}`} className="h-8 min-w-12 rounded-md text-center tabular-nums" style={{ background: `color-mix(in oklab, #0d9488 ${Math.round(8 + p * 0.85)}%, white)`, color: p > 55 ? "white" : "var(--text)" }}>{p}%</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Two-part split (e.g. NFC vs typed): a single bar with two slot colours, gap between, and a legend row. */
export function Split({ parts }: { parts: { name: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (!total) return null;
  return (
    <div>
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-full">
        {parts.map((p) => p.value > 0 && <div key={p.name} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} title={`${p.name}: ${fmt(p.value)}`} />)}
      </div>
      <ul className="mt-3 space-y-1.5 text-[13px]">
        {parts.map((p) => <li key={p.name} className="flex items-center justify-between"><span className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: p.color }} />{p.name}</span><span className="tabular-nums text-muted">{fmt(p.value)} · {Math.round((p.value / total) * 100)}%</span></li>)}
      </ul>
    </div>
  );
}
