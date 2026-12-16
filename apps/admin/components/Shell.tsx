"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  LayoutDashboard, Filter, ShieldCheck, Repeat, Stethoscope, BadgeCheck, Users, Settings, LogOut, Download,
  AlertTriangle, MessageSquare, FlaskConical, Nfc, ScrollText, RefreshCw,
} from "lucide-react";
import { cx } from "./ui";
import { useSession } from "@/lib/session";
import { useDash } from "@/lib/dashboard";

const NAV: { group: string; items: { href?: string; label: string; icon: typeof LayoutDashboard }[] }[] = [
  { group: "Insights", items: [
    { href: "/", label: "Overview", icon: LayoutDashboard },
    { href: "/funnels", label: "Funnels", icon: Filter },
    { href: "/trust", label: "Trust & privacy", icon: ShieldCheck },
    { href: "/retention", label: "Retention", icon: Repeat },
    { href: "/doctors", label: "Doctor usage", icon: Stethoscope },
  ] },
  { group: "Research", items: [
    { label: "Friction & quality", icon: AlertTriangle },
    { label: "Surveys & feedback", icon: MessageSquare },
    { label: "Experiments", icon: FlaskConical },
  ] },
  { group: "Operations", items: [
    { href: "/verification", label: "Doctor verification", icon: BadgeCheck },
    { href: "/users", label: "Pilot users", icon: Users },
    { label: "Tags & devices", icon: Nfc },
    { label: "Audit log", icon: ScrollText },
    { href: "/settings", label: "Settings", icon: Settings },
  ] },
];

export const INSIGHT_PATHS = ["/", "/funnels", "/trust", "/retention", "/doctors"];

export function Shell({ title, sub, onExport, children }: { title: string; sub?: string; onExport?: () => void; children: ReactNode }) {
  const path = usePathname();
  const { session, signOut } = useSession();
  const d = useDash();
  const insights = INSIGHT_PATHS.includes(path);
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 flex h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface px-3 py-5">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-sm font-bold text-white">D</span>
          <div><p className="text-[15px] font-semibold leading-5">DTM Console</p><p className="text-[11px] text-muted">Pilot · research</p></div>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto">
          {NAV.map((g) => (
            <div key={g.group}>
              <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{g.group}</p>
              <ul className="space-y-0.5">
                {g.items.map((it) => {
                  const Icon = it.icon;
                  if (!it.href) return (
                    <li key={it.label} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-muted/70" title="Planned after the pilot">
                      <Icon className="size-4" aria-hidden /><span className="flex-1">{it.label}</span><span className="rounded bg-bg px-1.5 text-[10px] font-semibold">Soon</span>
                    </li>
                  );
                  const active = path === it.href;
                  return (
                    <li key={it.label}>
                      <Link href={it.href} className={cx("flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px]", active ? "bg-primary-soft font-semibold text-primary" : "hover:bg-bg")}>
                        <Icon className="size-4" aria-hidden />{it.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="mt-4 border-t border-line pt-3">
          <p className="truncate px-2 text-xs text-muted" title={session?.user.email}>{session?.user.email}</p>
          <button onClick={signOut} className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] hover:bg-bg"><LogOut className="size-4" aria-hidden />Sign out</button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-line bg-bg/90 px-8 py-4 backdrop-blur">
          <div className="mr-auto">
            <h1 className="flex items-center gap-2 text-xl font-semibold">{title}
              {insights && d.sample && <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-xs font-semibold text-amber">Sample data · prototype</span>}
            </h1>
            {sub && <p className="text-[13px] text-muted">{sub}</p>}
          </div>
          {insights && <>
            <div className="flex rounded-xl border border-line bg-surface p-0.5" role="group" aria-label="Period">
              {[7, 30, 90].map((n) => (
                <button key={n} onClick={() => d.setDays(n)} aria-pressed={d.days === n} className={cx("h-8 rounded-lg px-3 text-[13px] font-semibold", d.days === n ? "bg-primary text-white" : "text-muted hover:text-ink")}>{n} days</button>
              ))}
            </div>
            <Toggle on={d.includeDemo} disabled={d.sample} onChange={d.setIncludeDemo}>Include demo accounts</Toggle>
            <Toggle on={d.sample} onChange={d.setSample}>Sample data</Toggle>
            <button onClick={d.reload} className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-muted hover:text-ink" aria-label="Refresh" title="Refresh"><RefreshCw className={cx("size-4", d.loading && "animate-spin")} /></button>
          </>}
          {onExport && <button onClick={onExport} className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold hover:bg-bg"><Download className="size-4" aria-hidden />Export CSV</button>}
        </header>
        <main className="px-8 py-6">{children}</main>
      </div>
    </div>
  );
}

function Toggle({ on, onChange, disabled, children }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean; children: ReactNode }) {
  return (
    <label className={cx("flex cursor-pointer items-center gap-2 text-[13px]", disabled && "cursor-default opacity-50")}>
      <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className={cx("relative h-5 w-9 rounded-full transition-colors", on ? "bg-primary" : "bg-line")}>
        <span className={cx("absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left]", on ? "left-[18px]" : "left-0.5")} />
      </button>
      {children}
    </label>
  );
}

/** Loading / error states shared by insight pages. */
export function DashState() {
  const d = useDash();
  if (d.error) return <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-sos">{d.error}</p>;
  if (!d.data) return <p className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">Loading…</p>;
  return null;
}
