"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, Home, Users, UserPlus, Activity, Nfc, type LucideIcon } from "lucide-react";
import type { ReactNode, InputHTMLAttributes, TextareaHTMLAttributes, SelectHTMLAttributes, ButtonHTMLAttributes } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** Phone-width page shell. */
export function Screen({ children, tone = "bg", pad = true, withTabs = false }: {
  children: ReactNode; tone?: "bg" | "sos"; pad?: boolean; withTabs?: boolean;
}) {
  return (
    <div className={cx("mx-auto min-h-dvh w-full max-w-[440px]", tone === "sos" ? "bg-sos-soft" : "bg-bg")}>
      <div className={cx(pad && "px-4", withTabs ? "pb-28" : "pb-8")}>{children}</div>
    </div>
  );
}

export function TopBar({ title, back = true, action }: { title: string; back?: boolean | string; action?: ReactNode }) {
  const router = useRouter();
  return (
    <header className="flex h-14 items-center gap-3 pt-2">
      {back && (
        typeof back === "string" ? (
          <Link href={back} aria-label="Back" className="grid size-10 place-items-center rounded-full bg-surface shadow-sm">
            <ChevronLeft className="size-5" />
          </Link>
        ) : (
          <button onClick={() => router.back()} aria-label="Back" className="grid size-10 place-items-center rounded-full bg-surface shadow-sm">
            <ChevronLeft className="size-5" />
          </button>
        )
      )}
      <h1 className="flex-1 truncate text-xl font-semibold">{title}</h1>
      {action}
    </header>
  );
}

export function IconButton({ icon: Icon, label, onClick, href }: { icon: LucideIcon; label: string; onClick?: () => void; href?: string }) {
  const cls = "grid size-10 place-items-center rounded-full bg-surface shadow-sm";
  if (href) return <Link href={href} aria-label={label} className={cls}><Icon className="size-5" /></Link>;
  return <button onClick={onClick} aria-label={label} className={cls}><Icon className="size-5" /></button>;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  const pad = /(^|\s)p-\d/.test(className ?? "") ? "" : "p-4";
  return <div className={cx("rounded-2xl bg-surface shadow-[0_1px_3px_rgb(15_23_42/0.06)]", pad, className)}>{children}</div>;
}

export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-0.5 pb-2 pt-5">
      <p className="text-[13px] font-semibold uppercase tracking-wide text-muted">{children}</p>
      {action}
    </div>
  );
}

type Tone = "primary" | "blue" | "violet" | "amber" | "green" | "sos";
const toneCls: Record<Tone, string> = {
  primary: "bg-primary-soft text-primary",
  blue: "bg-blue-soft text-blue",
  violet: "bg-violet-soft text-violet",
  amber: "bg-amber-soft text-amber",
  green: "bg-green-soft text-green",
  sos: "bg-sos-soft text-sos",
};

export function IconTile({ icon: Icon, tone = "primary", size = 40 }: { icon: LucideIcon; tone?: Tone; size?: number }) {
  return (
    <span className={cx("grid shrink-0 place-items-center rounded-xl", toneCls[tone])} style={{ width: size, height: size }}>
      <Icon className="size-5" />
    </span>
  );
}

export function Pill({ children, tone = "primary" }: { children: ReactNode; tone?: Tone | "neutral" }) {
  return (
    <span className={cx("inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold",
      tone === "neutral" ? "bg-bg text-muted" : toneCls[tone])}>{children}</span>
  );
}

export function ListRow({ icon, tone, title, subtitle, meta, href, onClick, chevron = true }: {
  icon?: LucideIcon; tone?: Tone; title: ReactNode; subtitle?: ReactNode; meta?: ReactNode; href?: string; onClick?: () => void; chevron?: boolean;
}) {
  const inner = (
    <>
      {icon && <IconTile icon={icon} tone={tone} />}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate font-semibold">{title}</span>
        {subtitle && <span className="block truncate text-[13px] text-muted">{subtitle}</span>}
      </span>
      {meta && <span className="shrink-0 text-[13px] text-muted">{meta}</span>}
      {chevron && (href || onClick) && <ChevronRight className="size-5 shrink-0 text-muted" />}
    </>
  );
  const cls = "flex w-full items-center gap-3 rounded-2xl bg-surface px-4 py-3.5 shadow-[0_1px_3px_rgb(15_23_42/0.06)]";
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  if (onClick) return <button onClick={onClick} className={cls}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

export function Button({ variant = "primary", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "soft" | "outline" | "danger" | "ghost" }) {
  const v = {
    primary: "bg-primary text-white shadow-[0_6px_16px_rgb(14_124_120/0.25)] disabled:opacity-50",
    soft: "bg-primary-soft text-primary",
    outline: "bg-surface text-ink border border-line",
    danger: "bg-sos-soft text-sos",
    ghost: "text-primary",
  }[variant];
  const w = /(^|\s)w-/.test(className ?? "") ? "" : "w-full";
  return <button className={cx(w, "flex h-13 items-center justify-center gap-2 rounded-2xl px-5 text-base font-semibold transition active:scale-[0.99]", v, className)} {...props} />;
}

export function Field({ label, optional, children, hint }: { label: string; optional?: boolean; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[13px] font-semibold">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

const inputCls = "w-full rounded-2xl border border-line bg-surface px-4 text-base outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/15";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputCls, "h-13", props.className)} />;
}
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(inputCls, "min-h-20 py-3", props.className)} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(inputCls, "h-13 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2220%22 height=%2220%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2364748b%22 stroke-width=%222%22><path d=%22M6 9l6 6 6-6%22/></svg>')] bg-[right_14px_center] bg-no-repeat pr-10", props.className)} />;
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx("relative h-7 w-12 shrink-0 rounded-full transition", on ? "bg-primary" : "bg-line")}>
      <span className={cx("absolute top-0.5 size-6 rounded-full bg-white shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

export function Chips<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)}
          className={cx("shrink-0 rounded-full px-4 py-2 text-sm font-semibold",
            value === o.value ? "bg-ink text-white" : "border border-line bg-surface text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
      <IconTile icon={Icon} />
      <p className="mt-3 font-semibold">{title}</p>
      {body && <p className="mt-1 text-sm text-muted">{body}</p>}
      {action && <div className="mt-4 w-full">{action}</div>}
    </div>
  );
}

export function Spinner() {
  return <div className="mx-auto my-16 size-8 animate-spin rounded-full border-[3px] border-primary-soft border-t-primary" aria-label="Loading" />;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-xl bg-sos-soft px-3 py-2 text-sm text-sos">{children}</p>;
}

const tabs = [
  { href: "/", label: "Home", icon: Home },
  { href: "/patients", label: "Patients", icon: Users },
  { href: "/new", label: "New", icon: UserPlus },
  { href: "/activity", label: "Activity", icon: Activity },
];

export function TabBar({ onScan }: { onScan: () => void }) {
  const path = usePathname();
  const isActive = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[440px] border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="relative grid grid-cols-5 items-end px-2 pt-2">
        {tabs.slice(0, 2).map((t) => <Tab key={t.href} {...t} active={isActive(t.href)} />)}
        <div className="flex justify-center">
          <button onClick={onScan} aria-label="Scan a patient tag"
            className="-mt-8 grid size-16 place-items-center rounded-full border-4 border-surface bg-primary text-white shadow-[0_8px_20px_rgb(14_124_120/0.4)]">
            <Nfc className="size-7" />
          </button>
        </div>
        {tabs.slice(2).map((t) => <Tab key={t.href} {...t} active={isActive(t.href)} />)}
      </div>
    </nav>
  );
}

function Tab({ href, label, icon: Icon, active }: { href: string; label: string; icon: LucideIcon; active: boolean }) {
  return (
    <Link href={href} className={cx("flex flex-col items-center gap-1 pb-2 text-xs font-semibold", active ? "text-primary" : "text-muted")}>
      <Icon className="size-6" strokeWidth={active ? 2.2 : 1.8} />
      {label}
    </Link>
  );
}

export function formatDate(d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" }) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-IN", opts);
}

export function ageFrom(dob: string | null): number | null {
  if (!dob) return null;
  const b = new Date(dob), n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");
}
