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
