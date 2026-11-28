import { templates } from "@/lib/agent/templates";
import type { Block, LineView } from "@/lib/agent/types";
import { lineAmount, SHOP, SKU_BY_ID } from "@/lib/catalog";
import { PreviewStage, type Story } from "./preview-stage";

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
const PLACED: Block = { type: "text", text: t.placed };

const SUMMARY = [
  `Example order. A customer writes "${ORDER_SAID}" and Parchi replies "${t.added(FIRST.map(said))}"`,
  `The customer adds "${MAGGI_SAID}". ${sku("maggi").name} is out of stock, so Parchi offers ${SUBSTITUTE_IDS.map((id) => option(id).label).join(" or ")}.`,
  `The customer picks ${sku("yippee").name}. The bill from ${SHOP.name} lists ${ORDER.map((l) => `${said(l)} ${rupees(l.amount)}`).join(", ")}, total ${rupees(TOTAL)}.`,
  `The customer confirms and Parchi replies "${t.placed}" The same order shows on the shop board as New.`,
].join(" ");

const STORY: Story = {
  shop: { name: SHOP.name, area: SHOP.area },
  orderSaid: ORDER_SAID,
  maggiSaid: MAGGI_SAID,
  added: ADDED,
  maggiOut: MAGGI_OUT,
  substitutes: SUBSTITUTES,
  bill: BILL,
  placed: PLACED,
  ticket: {
    id: "K7R2M",
    meta: "10:42 AM · Hinglish",
    lines: ORDER.map((l) => ({ ...l, amount: rupees(l.amount) })),
    total: rupees(TOTAL),
  },
};

export function Preview() {
  return <PreviewStage story={STORY} summary={SUMMARY} />;
}
