"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return links.map(({ href, label }) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`whitespace-nowrap border-l-2 px-3 py-2 text-sm transition-colors ${
          active
            ? "border-gold-500 bg-white/5 font-medium text-white"
            : "border-transparent text-white/80 hover:bg-white/5 hover:text-white"
        }`}
      >
        {label}
      </Link>
    );
  });
}
