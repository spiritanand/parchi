import { SendHorizontal } from "lucide-react";
import { templates } from "@/lib/agent/templates";
import type { Block, LineView } from "@/lib/agent/types";
import { lineAmount, SHOP, SKU_BY_ID } from "@/lib/catalog";
import { StaticBlock } from "./static-block";

const t = templates("hinglish");
const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

function sku(id: string) {
  const found = SKU_BY_ID.get(id);
  if (!found) throw new Error(`Landing preview: no catalog item "${id}"`);
  return found;
}

function line(id: string, qty: number): LineView {
  const item = sku(id);
  return {
    name: item.name,
    qty: t.qty(item.unit, qty),
    amount: lineAmount(item, qty),
  };
}

const said = (l: LineView) => `${l.name} ${l.qty}`;
const option = (id: string) => ({
  skuId: id,
  qty: 1,
  label: `${sku(id).name} · ${t.price(sku(id))}`,
});

const FIRST = [
  line("atta-loose", 2),
  line("butter-amul-100", 1),
  line("onion", 0.5),
];
const ORDER = [...FIRST, line("yippee", 1)];
const TOTAL = ORDER.reduce((sum, l) => sum + l.amount, 0);

const SUBSTITUTE_IDS = ["yippee", "top-ramen"];

const ORDER_SAID =
  "bhaiya 2 kilo aata, ek amul butter aur aadha kilo pyaaz bhej do";
const MAGGI_SAID = "aur ek maggi";

const ADDED: Block = { type: "text", text: t.added(FIRST.map(said)) };
const MAGGI_OUT: Block = {
  type: "text",
  text: t.outOfStockWithSubs(sku("maggi").name),
};
const SUBSTITUTES: Block = {
  type: "options",
  options: SUBSTITUTE_IDS.map(option),
};
const BILL: Block = {
  type: "bill",
  title: t.billTitle,
  shop: SHOP.name,
  lines: ORDER,
  total: TOTAL,
  totalLabel: t.total,
  confirmLabel: t.confirm,
  changeLabel: t.change,
  token: 0,
};

const SUMMARY = [
  `Example order. A customer writes "${ORDER_SAID}" and Parchi replies "${t.added(FIRST.map(said))}"`,
  `The customer adds "${MAGGI_SAID}". ${sku("maggi").name} is out of stock, so Parchi offers ${SUBSTITUTE_IDS.map((id) => option(id).label).join(" or ")}.`,
  `The customer picks ${sku("yippee").name}. The bill from ${SHOP.name} lists ${ORDER.map((l) => `${said(l)} ${rupees(l.amount)}`).join(", ")}, total ${rupees(TOTAL)}.`,
  "Once confirmed, the same order shows on the shop board as New.",
].join(" ");

const MOTION = `
@keyframes parchi-land {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
.parchi-land { animation: parchi-land 560ms cubic-bezier(0.16, 1, 0.3, 1) 450ms both; }
@media (prefers-reduced-motion: reduce) {
  .parchi-land { animation: none; }
}
`;

// Same classes as Bubble in src/components/chat.tsx.
function Bubble({ children }: { children: string }) {
  return (
    <p className="ml-auto max-w-[85%] rounded-lg border border-line bg-raise px-4 py-2.5 text-base leading-relaxed break-words">
      {children}
    </p>
  );
}

function ChatCard() {
  return (
    <div className="overflow-hidden rounded-lg bg-paper text-ink">
      <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
        <span className="text-[15px] font-medium">{SHOP.name}</span>
        <span className="text-meta text-muted">{SHOP.area}</span>
      </div>
      <div className="flex flex-col gap-6 px-4 py-5">
        <div className="flex flex-col gap-3">
          <Bubble>{ORDER_SAID}</Bubble>
          <StaticBlock block={ADDED} />
        </div>
        <div className="flex flex-col gap-3">
          <Bubble>{MAGGI_SAID}</Bubble>
          <StaticBlock block={MAGGI_OUT} />
          <StaticBlock block={SUBSTITUTES} />
        </div>
        <StaticBlock block={BILL} />
      </div>
      <div className="border-t border-line px-4 pt-3 pb-3">
        <div className="flex gap-2">
          <div className="input flex h-12 items-center text-base text-muted">
            2 kilo aata, ek Amul butter…
          </div>
          <div className="btn h-12 px-5 opacity-40">
            <SendHorizontal size={18} strokeWidth={1.75} />
          </div>
        </div>
      </div>
    </div>
  );
}

// Same markup as an order on src/app/shop/page.tsx.
function Ticket() {
  return (
    <div className="parchi flex flex-col gap-3.5 text-ink">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xl leading-tight font-medium tracking-[0.04em]">
            K7R2M
          </p>
          <p className="pt-0.5 text-meta text-muted tabular-nums">
            10:42 AM · Hinglish
          </p>
        </div>
        <span className="chip-warn mt-1 shrink-0">
          <span className="dot" />
          New
        </span>
      </div>
      <div className="parchi-rule" />
      <ul className="flex flex-col gap-1.5">
        {ORDER.map((l) => (
          <li key={l.name} className="parchi-line text-[13px]">
            <span className="min-w-0 break-words">{l.name}</span>
            <span className="parchi-leader" />
            <span className="shrink-0 text-muted tabular-nums">{l.qty}</span>
            <span className="w-12 shrink-0 text-right tabular-nums">
              {rupees(l.amount)}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-4 border-t border-ink pt-2.5">
        <span className="text-[15px] font-medium">Total</span>
        <span className="font-mono text-lg font-medium tabular-nums">
          {rupees(TOTAL)}
        </span>
      </p>
      <div className="btn-ghost w-full">Mark packed</div>
    </div>
  );
}

export function Preview() {
  return (
    <div className="w-full max-w-[400px] lg:max-w-none">
      <style href="parchi-landing-motion" precedence="default">
        {MOTION}
      </style>
      <p className="sr-only">{SUMMARY}</p>
      <div
        aria-hidden
        inert
        className="pointer-events-none grid gap-8 select-none lg:grid-cols-[minmax(0,1fr)_202px] lg:items-end lg:gap-3"
      >
        <div>
          <p className="stage-label pb-2.5">Order chat</p>
          <div className="[zoom:0.875] lg:[zoom:0.8]">
            <ChatCard />
          </div>
        </div>
        <div className="parchi-land max-w-[280px] lg:max-w-none">
          <p className="stage-label pb-2.5">Shop board</p>
          <div className="[zoom:0.875] lg:[zoom:0.7]">
            <Ticket />
          </div>
        </div>
      </div>
    </div>
  );
}
