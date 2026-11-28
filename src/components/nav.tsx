"use client";

import { ReceiptText } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const LINKS = [
  { href: "/order", label: "Order chat" },
  { href: "/shop", label: "Shop board" },
] as const;

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="Parchi home">
      <ReceiptText size={19} strokeWidth={1.75} className="text-brand" />
      <span className="text-[21px] leading-none font-semibold tracking-[-0.03em]">
        parchi<span className="text-brand">.</span>
      </span>
    </Link>
  );
}

export function Nav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Pages" className="flex items-center gap-1">
      {LINKS.map((link) => {
        const current = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current ? "page" : undefined}
            className={`rounded-md px-2 py-1.5 text-sm whitespace-nowrap transition-colors sm:px-2.5 ${
              current
                ? "bg-raise font-medium text-ink"
                : "text-muted hover:text-ink"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Header({
  wide = false,
  children,
}: {
  wide?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="shrink-0 border-b border-line">
      <div
        className={`flex h-14 items-center justify-between gap-3 ${
          wide ? "px-4 sm:px-6" : "rails"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3 sm:gap-6">
          <Brand />
          <Nav />
        </div>
        {children && (
          <div className="flex shrink-0 items-center gap-2">{children}</div>
        )}
      </div>
    </header>
  );
}
