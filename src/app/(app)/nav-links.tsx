"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ links }: { links: { href: string; label: string; locked?: boolean }[] }) {
  const pathname = usePathname();
  return links.map(({ href, label, locked }) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`whitespace-nowrap md:whitespace-normal border-l-2 px-3 py-2 text-sm transition-colors ${
          active
            ? "border-gold-500 bg-white/5 font-medium text-white"
            : "border-transparent text-white/80 hover:bg-white/5 hover:text-white"
        }`}
      >
        <span className="inline-flex items-center gap-2">
          {label}
          {locked && <LockIcon />}
        </span>
      </Link>
    );
  });
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      role="img"
      aria-label="Locked"
      className="shrink-0 text-slate-300"
    >
      <rect x="3" y="7" width="10" height="7" rx="1" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}
