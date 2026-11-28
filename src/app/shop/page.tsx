import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/nav";
import { CATALOG, qtyLabel, SHOP } from "@/lib/catalog";
import { listOrders } from "@/lib/orders";
import { getOutOfStock } from "@/lib/stock";
import { markPacked } from "./actions";
import { AutoRefresh } from "./auto-refresh";
import { ResetButton } from "./reset-button";
import { type StockRow, StockTable } from "./stock-table";
import { SubmitButton } from "./submit-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Shop board — Parchi",
  robots: { index: false },
};

const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
});

const LANG_LABEL: Record<string, string> = {
  hinglish: "Hinglish",
  hindi: "हिंदी",
  english: "English",
};

export default async function Shop({ searchParams }: PageProps<"/shop">) {
  const [orders, outOfStock, params] = await Promise.all([
    listOrders(),
    getOutOfStock(),
    searchParams,
  ]);
  const showAll = params.view === "all";
  const today = dayFormat.format(Date.now());
  const newOrders = orders.filter((o) => o.status === "new");
  const newCount = newOrders.length;
  const shown = showAll ? orders : newOrders;
  const tabs = [
    { href: "/shop", label: "New", count: newCount, active: !showAll },
    {
      href: "/shop?view=all",
      label: "All",
      count: orders.length,
      active: showAll,
    },
  ];
  const todayTotal = orders
    .filter((o) => dayFormat.format(o.createdAt) === today)
    .reduce((sum, o) => sum + o.total, 0);
  const stockRows: StockRow[] = CATALOG.map((s) => ({
    id: s.id,
    name: s.name,
    hi: s.hi,
    aliases: s.aliases,
    group: s.group,
    unit: s.unit,
    price: s.price,
    inStock: !outOfStock.has(s.id),
  }));

  return (
    <div className="flex min-h-dvh flex-col">
      <Header>
        <p className="hidden text-sm text-muted md:block">
          <span className="text-ink">{SHOP.name}</span> · {SHOP.area}
        </p>
        <AutoRefresh />
      </Header>

      <main className="rails flex-1 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pt-10 pb-6">
          <div>
            <h1 className="text-title">Orders</h1>
            <p className="pt-1 text-base text-muted tabular-nums">
              {orders.length === 0
                ? "No orders yet"
                : `${newCount} new · ${rupees(todayTotal)} today`}
            </p>
          </div>
          <ResetButton />
        </div>

        {orders.length > 0 && (
          <nav
            aria-label="Orders shown"
            className="mb-6 inline-flex rounded-md border border-line-strong p-0.5"
          >
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                scroll={false}
                aria-current={tab.active ? "page" : undefined}
                className={`inline-flex h-8.5 items-center gap-1.5 rounded-[4px] px-3 text-meta font-medium whitespace-nowrap transition-colors ${
                  tab.active
                    ? "bg-ink text-paper"
                    : "text-ink-2 hover:bg-wash hover:text-ink"
                }`}
              >
                {tab.label}
                <span
                  className={`tabular-nums ${tab.active ? "text-paper/70" : "text-muted"}`}
                >
                  {tab.count}
                </span>
              </Link>
            ))}
          </nav>
        )}

        {orders.length === 0 ? (
          <p className="max-w-[60ch] pb-12 text-base leading-relaxed text-ink-2">
            Orders confirmed in the chat appear here within a couple of seconds.{" "}
            <Link href="/order" className="link whitespace-nowrap">
              Open the order chat
            </Link>
          </p>
        ) : shown.length === 0 ? (
          <p className="max-w-[60ch] pb-12 text-base leading-relaxed text-ink-2">
            Nothing waiting to be packed. New orders appear here within a couple
            of seconds.{" "}
            <Link
              href="/shop?view=all"
              scroll={false}
              className="link whitespace-nowrap"
            >
              See all orders
            </Link>
          </p>
        ) : (
          <ul className="grid items-start gap-x-5 gap-y-6 pb-14 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((order) => {
              const isNew = order.status === "new";
              return (
                <li key={order.id} className="parchi flex flex-col gap-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-2xl leading-tight font-medium tracking-[0.04em]">
                        {order.id}
                      </p>
                      <p className="pt-0.5 text-meta text-muted tabular-nums">
                        {timeFormat.format(order.createdAt)} ·{" "}
                        {LANG_LABEL[order.lang] ?? order.lang}
                        {order.phone ? ` · ${order.phone}` : ""}
                      </p>
                    </div>
                    {isNew ? (
                      <span className="chip-warn mt-1 shrink-0">
                        <span className="dot" />
                        New
                      </span>
                    ) : (
                      <span className="chip-mute mt-1 shrink-0">Packed</span>
                    )}
                  </div>
                  <div className="parchi-rule" />
                  <ul className="flex flex-col gap-1.5">
                    {order.lines.map((line) => (
                      <li key={line.skuId} className="parchi-line text-[13px]">
                        <span className="min-w-0 break-words">{line.name}</span>
                        <span className="parchi-leader" />
                        <span className="shrink-0 text-muted tabular-nums">
                          {qtyLabel(line.unit, line.qty)}
                        </span>
                        <span className="w-12 shrink-0 text-right tabular-nums">
                          {rupees(line.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="flex items-baseline justify-between gap-4 border-t border-ink pt-2.5">
                    <span className="text-[15px] font-medium">Total</span>
                    <span className="font-mono text-lg font-medium tabular-nums">
                      {rupees(order.total)}
                    </span>
                  </p>
                  {isNew && (
                    <form action={markPacked.bind(null, order.id)}>
                      <SubmitButton className="btn-ghost w-full">
                        Mark packed
                      </SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <section className="section sm:pt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 pb-5">
            <h2 className="text-heading">Stock</h2>
            <p className="text-sm text-muted">
              The order desk reads stock on every message.
            </p>
          </div>
          <StockTable rows={stockRows} />
        </section>
      </main>
    </div>
  );
}
