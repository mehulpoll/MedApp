"use client";

import type { ReactNode, ButtonHTMLAttributes } from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export const fmt = (n: number) => n.toLocaleString("en-IN");
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

export function Card({ title, sub, action, children, className }: { title?: string; sub?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-2xl border border-line bg-surface p-5", className)}>
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div>{title && <h2 className="text-[15px] font-semibold">{title}</h2>}{sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}</div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

/** Headline number with an optional change vs the previous period. */
export function Kpi({ label, value, delta, deltaUnit = "%", note, goodWhenUp = true }: {
  label: string; value: string; delta?: number | null; deltaUnit?: "%" | "pts"; note?: string; goodWhenUp?: boolean;
}) {
  const up = (delta ?? 0) >= 0;
  const good = up === goodWhenUp;
  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1 text-[28px] font-semibold leading-9 tracking-tight">{value}</p>
      <p className="mt-1.5 flex items-center gap-2 text-xs text-muted">
        {delta !== undefined && delta !== null && (
          <span className={cx("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold", good ? "bg-green-soft text-green" : "bg-sos-soft text-sos")}>
            {up ? <TrendingUp className="size-3.5" aria-hidden /> : <TrendingDown className="size-3.5" aria-hidden />}
            {up ? "+" : ""}{delta}{deltaUnit === "%" ? "%" : " pts"}
          </span>
        )}
        {note}
      </p>
    </section>
  );
}

export function Button({ variant = "primary", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "danger" | "soft" }) {
  const v = {
    primary: "bg-primary text-white hover:brightness-95 disabled:opacity-50",
    outline: "border border-line bg-surface hover:bg-bg disabled:opacity-50",
    danger: "bg-sos-soft text-sos hover:brightness-95 disabled:opacity-50",
    soft: "bg-primary-soft text-primary hover:brightness-95 disabled:opacity-50",
  }[variant];
  return <button className={cx("inline-flex h-9 items-center justify-center gap-2 rounded-xl px-3.5 text-sm font-semibold", v, className)} {...p} />;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "green" | "amber" | "red" | "blue" | "primary"; children: ReactNode }) {
  const t = { neutral: "bg-bg text-muted", green: "bg-green-soft text-green", amber: "bg-amber-soft text-amber", red: "bg-sos-soft text-sos", blue: "bg-blue-soft text-blue", primary: "bg-primary-soft text-primary" }[tone];
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", t)}>{children}</span>;
}

export function Insight({ tone, children }: { tone: "good" | "warn" | "bad" | "info"; children: ReactNode }) {
  const t = { good: "bg-primary-soft text-[#0b6f66]", warn: "bg-amber-soft text-[#8a5300]", bad: "bg-sos-soft text-[#a3282c]", info: "bg-bg text-ink" }[tone];
  return <p className={cx("rounded-xl px-3.5 py-2.5 text-[13px] leading-5", t)}>{children}</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="grid h-full min-h-24 place-items-center rounded-xl bg-bg px-4 py-6 text-center text-[13px] text-muted">{children}</p>;
}
