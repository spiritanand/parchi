import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/motion";
import { Brand } from "@/components/nav";

const REPO = "https://github.com/spiritanand/parchi";

type Item = { href: string; label: string; page?: boolean };

const GROUPS: Array<{ title: string; links: Item[] }> = [
  {
    title: "Product",
    links: [
      { href: "/order", label: "Order chat", page: true },
      { href: "/shop", label: "Shop board", page: true },
    ],
  },
  {
    title: "For developers",
    links: [
      { href: "#order-api", label: "Order API" },
      { href: "/llms.txt", label: "Instructions for agents" },
      { href: "/api/v1/catalog", label: "Items and stock as JSON" },
      { href: REPO, label: "Source code" },
      { href: `${REPO}/issues`, label: "Roadmap" },
    ],
  },
];

const linkClass =
  "group inline-flex min-h-11 items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink sm:min-h-9";

function FooterLink({ href, label, page }: Item) {
  if (page) {
    return (
      <Link href={href} className={linkClass}>
        {label}
      </Link>
    );
  }
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      className={linkClass}
      {...(external && { target: "_blank", rel: "noreferrer" })}
    >
      {label}
      {external && (
        <ArrowUpRight
          size={14}
          strokeWidth={1.75}
          aria-hidden
          className="text-muted transition-colors group-hover:text-brand"
        />
      )}
    </a>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="rails">
        <Reveal className="grid gap-10 py-12 sm:py-14 lg:grid-cols-[1fr_1.12fr] lg:gap-0">
          <div className="lg:pr-12">
            <Brand />
            <p className="mt-4 max-w-xs text-base leading-relaxed text-ink-2">
              Takes orders on chat for your kirana shop and makes the bill.
            </p>
            <p className="mt-3 max-w-xs text-meta text-muted">
              Sharma Kirana Store on this site is a sample shop. Its items,
              prices and orders are made up.
            </p>
          </div>
          <div className="grid gap-8 sm:grid-cols-2 lg:pl-(--rail-pad)">
            {GROUPS.map((group) => (
              <nav key={group.title} aria-label={group.title}>
                <p className="label">{group.title}</p>
                <ul className="mt-1.5 flex flex-col">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <FooterLink {...link} />
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </Reveal>
        <div className="hairline flex flex-col gap-1 py-5 text-meta text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 Parchi</span>
          <span>Runs on gpt-oss-120b, an open-weight model</span>
        </div>
      </div>
    </footer>
  );
}
