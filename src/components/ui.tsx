import type { ComponentProps, ReactNode } from "react";

// Small set of shared components that follow CLAUDE.md > Design.

type Variant = "primary" | "secondary" | "onNavy" | "onNavyOutline" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-navy-700 text-white hover:bg-navy-900",
  secondary: "border border-navy-500 text-navy-700 hover:bg-navy-500/10",
  onNavy: "bg-white text-navy-900 hover:bg-paper",
  onNavyOutline: "border border-white text-white hover:bg-white/10",
  danger: "border border-danger text-danger hover:bg-danger/10",
};

export function buttonClass(variant: Variant = "primary", extra = "") {
  return `inline-flex items-center justify-center gap-2 rounded-btn px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${variants[variant]} ${extra}`;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-card border border-rule bg-white ${className}`}>{children}</div>
  );
}

export function Eyebrow({ children, onNavy = false }: { children: ReactNode; onNavy?: boolean }) {
  return (
    <p
      className={`text-xs font-medium uppercase tracking-[0.2em] ${onNavy ? "text-slate-300" : "text-navy-500"}`}
    >
      {children}
    </p>
  );
}

export function PageTitle({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <div className="mb-8">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h1 className="mt-2 font-serif text-3xl font-semibold text-navy-700">{title}</h1>
      <div className="mt-4 h-px w-12 bg-navy-700" />
    </div>
  );
}

export function Wordmark({ onNavy = true }: { onNavy?: boolean }) {
  // Placeholder until the official PEVC wordmark SVG is added to /public.
  return (
    <span
      className={`font-serif text-lg font-semibold tracking-wide ${onNavy ? "text-white" : "text-navy-900"}`}
    >
      Michigan PEVC
    </span>
  );
}

export const inputClass =
  "mt-1 block w-full rounded-btn border border-rule bg-white px-3 py-2 text-sm font-normal";

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block text-sm font-medium ${className}`}>
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-ink/60">{hint}</span>}
    </label>
  );
}

type Tone = "neutral" | "gold" | "success" | "warning" | "danger" | "navy";

const tones: Record<Tone, string> = {
  neutral: "border-rule text-ink/70",
  // Gold is never used for text on white (contrast); it marks the border only.
  gold: "border-gold-500 bg-gold-500/15 text-ink",
  success: "border-success/40 text-success",
  warning: "border-warning/40 text-warning",
  danger: "border-danger/40 text-danger",
  navy: "border-navy-500/40 text-navy-700",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-btn border px-2 py-0.5 text-xs font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 font-serif text-xl font-semibold text-navy-700">{children}</h2>;
}
