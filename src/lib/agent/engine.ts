import type { OrderLine } from "@/db/schema";
import {
  CATALOG,
  lineAmount,
  priceLabel,
  qtyAllowed,
  qtyLabel,
  SHOP,
  SKU_BY_ID,
  type Sku,
  type Unit,
} from "@/lib/catalog";
import type { OrderInput } from "@/lib/orders";
import { getOutOfStock } from "@/lib/stock";
import type { ModelContext, ParseResult } from "./model";
import type { Action, ParsedTurn } from "./schema";
import {
  loadSession,
  recordTurn,
  saveSession,
  saveSessionWithOrder,
} from "./session";
import { type Templates, templates } from "./templates";
import type {
  Ask,
  Block,
  Lang,
  LineView,
  SessionState,
  Step,
  Tap,
  TurnInput,
  TurnRecord,
} from "./types";

export type Parser = (ctx: ModelContext) => Promise<ParseResult>;
export type TurnResult = {
  turn: TurnRecord;
  conflict: boolean;
  failed?: "model" | "db";
};
type PlacedBlock = Extract<Block, { type: "placed" }>;

const MAX_CHARS = 500;
const MAX_LINES = 30;
const BILL_TTL_MS = 10 * 60 * 1000;
const DEVANAGARI = /[ऀ-ॿ]/;
// Item names (aata, doodh, sugar) are in neither list, so a bare list of items keeps the session language.
const HINDI_WORDS = new Set(
  "ek teen char chaar paanch panch chhe chheh saat aath nau das aadha adha paav pav sawa dedh dhai paune aur bhi hai hain kya chahiye chaiye bhej bhejo bhejna bhejiye bhejdo de dedo dena dijiye kar karo kardo kijiye hata hatao hatado nikalo rehne mat nahi nahin bas itna itne kitna kitne kitni bana banao banado laga lagao lagado wala wale wali waala ka ki ke ko mein mai se haan han ji theek thik accha acha bhaiya bhai aap mujhe mera meri sab abhi aaj jaldi namaste dhanyavaad shukriya".split(
    " ",
  ),
);
const ENGLISH_WORDS = new Set(
  "please pls add send want need get give the and of an some also remove can could would i i'm me my is are have has with that's thats all thanks thank you how much what yes for to from more one two three four five six seven eight nine ten dozen half instead".split(
    " ",
  ),
);

// A message with no language signal ("amul gold", "asdf") keeps the session language instead of following the model's label.
function detectLang(message: string, current: Lang): Lang {
  if (DEVANAGARI.test(message)) return "hindi";
  const words = message.toLowerCase().match(/[a-z']+/g) ?? [];
  if (words.some((w) => HINDI_WORDS.has(w))) return "hinglish";
  if (words.some((w) => ENGLISH_WORDS.has(w))) return "english";
  return current;
}

type Line = ParsedTurn["lines"][number];

type Ctx = {
  sessionId: string;
  message: string;
  state: SessionState;
  oos: Set<string>;
  steps: Step[];
  reply: Block[];
  nowMs: number;
  save: boolean;
  cartTouched: boolean;
  failed?: "model";
  order?: { input: OrderInput; block: PlacedBlock; step: Step };
};

type Acc = {
  added: string[];
  updated: string[];
  removed: string[];
  bad: string[];
  notFound: string[];
  notInCart: string[];
  notUnderstood: boolean;
  outOfStock: string[];
  asks: Ask[];
};

const newAcc = (): Acc => ({
  added: [],
  updated: [],
  removed: [],
  bad: [],
  notFound: [],
  notInCart: [],
  notUnderstood: false,
  outOfStock: [],
  asks: [],
});

const T = (ctx: Ctx): Templates => templates(ctx.state.lang);

function step(
  ctx: Ctx,
  kind: Step["kind"],
  label: string,
  detail: string,
  status: Step["status"] = "info",
) {
  ctx.steps.push({ kind, label, detail, status });
}

const say = (ctx: Ctx, text: string) => ctx.reply.push({ type: "text", text });

const skuName = (lang: Lang, sku: Sku) =>
  lang === "hindi" ? sku.hi : sku.name;
const nameOf = (ctx: Ctx, sku: Sku) => skuName(ctx.state.lang, sku);
const itemLabel = (ctx: Ctx, sku: Sku, qty: number) =>
  `${nameOf(ctx, sku)} ${T(ctx).qty(sku.unit, qty)}`;
const optionLabel = (ctx: Ctx, sku: Sku) =>
  `${nameOf(ctx, sku)} · ${T(ctx).price(sku)}`;
const roundQty = (q: number) => Math.round(q * 1000) / 1000;
const quote = (s: string) => `"${s.slice(0, 40)}"`;
const norm = (s: string) =>
  s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

// "said" comes from the model, so it is shown to the customer only when it is their own words.
function echo(ctx: Ctx, said: string): string {
  const s = norm(said);
  return s && norm(ctx.message).includes(s) ? said.trim().slice(0, 40) : "";
}

function lineViews(ctx: Ctx, cart: SessionState["cart"]): LineView[] {
  return cart.flatMap((l) => {
    const sku = SKU_BY_ID.get(l.skuId);
    if (!sku) return [];
    return [
      {
        name: nameOf(ctx, sku),
        qty: T(ctx).qty(sku.unit, l.qty),
        amount: lineAmount(sku, l.qty),
      },
    ];
  });
}

function cartTotal(cart: SessionState["cart"]): number {
  return cart.reduce((sum, l) => {
    const sku = SKU_BY_ID.get(l.skuId);
    return sku ? sum + lineAmount(sku, l.qty) : sum;
  }, 0);
}

function pushCart(ctx: Ctx) {
  const t = T(ctx);
  ctx.reply.push({
    type: "cart",
    title: t.cartTitle,
    lines: lineViews(ctx, ctx.state.cart),
    total: cartTotal(ctx.state.cart),
    totalLabel: t.total,
    billLabel: t.getBill,
  });
}

// The unit ask.qty is counted in. A mixed which-question reads it as kg, so a weight never becomes a count of packs.
function askUnit(ask: Ask): Unit | null {
  if (ask.kind === "sub") return SKU_BY_ID.get(ask.subject)?.unit ?? null;
  const units = new Set(ask.options.map((id) => SKU_BY_ID.get(id)?.unit));
  return units.size === 1 ? ([...units][0] ?? null) : "kg";
}

const sameScript = (lang: Lang, s: string) =>
  (lang === "hindi") === DEVANAGARI.test(s);

function pushAsk(ctx: Ctx, ask: Ask) {
  const t = T(ctx);
  const unit = askUnit(ask);
  const subject =
    ask.kind === "sub"
      ? (() => {
          const sku = SKU_BY_ID.get(ask.subject);
          return t.outOfStockWithSubs(sku ? nameOf(ctx, sku) : ask.subject);
        })()
      : t.which(sameScript(ctx.state.lang, ask.subject) ? ask.subject : "");
  say(ctx, subject);
  ctx.reply.push({
    type: "options",
    options: ask.options.flatMap((id) => {
      const sku = SKU_BY_ID.get(id);
      if (!sku) return [];
      return [
        {
          skuId: id,
          qty: sku.unit === unit && qtyAllowed(sku.unit, ask.qty) ? ask.qty : 1,
          label: optionLabel(ctx, sku),
        },
      ];
    }),
  });
}

function pushBill(ctx: Ctx, token: number) {
  const t = T(ctx);
  ctx.reply.push({
    type: "bill",
    title: t.billTitle,
    shop: SHOP.name,
    lines: lineViews(ctx, ctx.state.cart),
    total: cartTotal(ctx.state.cart),
    totalLabel: t.total,
    confirmLabel: t.confirm,
    changeLabel: t.change,
    token,
  });
}

// Only the latest turn's buttons are live, so a turn that changes nothing shows the open bill, cart and questions again.
function showCurrent(ctx: Ctx) {
  if (ctx.state.pending) {
    pushBill(ctx, ctx.state.pending.createdTurn);
    return;
  }
  if (ctx.state.cart.length) pushCart(ctx);
  for (const ask of ctx.state.asks) pushAsk(ctx, ask);
}

function touchCart(ctx: Ctx) {
  ctx.cartTouched = true;
  if (ctx.state.pending) {
    step(
      ctx,
      "state",
      "bill cleared",
      `bill from turn ${ctx.state.pending.createdTurn} is stale · cart changed`,
      "info",
    );
    ctx.state.pending = null;
  }
}

function validIds(ctx: Ctx, line: Line): string[] {
  const ids = [...new Set(line.skuIds)];
  const valid = ids.filter((id) => SKU_BY_ID.has(id));
  const dropped = ids.filter((id) => !SKU_BY_ID.has(id));
  if (dropped.length)
    step(
      ctx,
      "guard",
      "unknown id dropped",
      `${dropped.map((d) => quote(d)).join(", ")} not in the catalog · ignored`,
      "blocked",
    );
  return valid.slice(0, 3);
}

function substitutes(ctx: Ctx, sku: Sku, exclude: string[]): string[] {
  return CATALOG.filter(
    (s) =>
      s.group === sku.group && !exclude.includes(s.id) && !ctx.oos.has(s.id),
  )
    .slice(0, 3)
    .map((s) => s.id);
}

function subAsk(ctx: Ctx, sku: Sku, qty: number, acc: Acc, exclude = [sku.id]) {
  const subs = substitutes(ctx, sku, exclude);
  step(
    ctx,
    "tool",
    "find_substitute",
    subs.length
      ? `${sku.name} → ${subs.map((id) => SKU_BY_ID.get(id)?.name).join(", ")} · same group, in stock`
      : `${sku.name} → nothing in stock in the same group`,
    subs.length ? "ok" : "blocked",
  );
  if (subs.length)
    acc.asks.push({ kind: "sub", subject: sku.id, qty, options: subs });
  else acc.outOfStock.push(nameOf(ctx, sku));
}

function addToCart(ctx: Ctx, sku: Sku, qty: number, acc: Acc): boolean {
  const line = ctx.state.cart.find((l) => l.skuId === sku.id);
  const next = roundQty((line?.qty ?? 0) + qty);
  if (!(qty > 0) || !qtyAllowed(sku.unit, next)) {
    step(
      ctx,
      "guard",
      "quantity",
      `${sku.name} ${qtyLabel(sku.unit, next)} · not allowed`,
      "blocked",
    );
    acc.bad.push(T(ctx).badQty(nameOf(ctx, sku), sku.unit));
    return false;
  }
  if (line) line.qty = next;
  else ctx.state.cart.push({ skuId: sku.id, qty: next });
  acc.added.push(itemLabel(ctx, sku, qty));
  touchCart(ctx);
  return true;
}

function addLine(ctx: Ctx, said: string, ids: string[], qty: number, acc: Acc) {
  const shown = echo(ctx, said);
  if (ids.length === 0) {
    step(
      ctx,
      "tool",
      "match_catalog",
      `${quote(said)} → not in catalog`,
      "blocked",
    );
    acc.notFound.push(shown);
    return;
  }
  const inStock = ids.filter((id) => !ctx.oos.has(id));
  const first = SKU_BY_ID.get(ids[0]) as Sku;
  if (inStock.length === 0) {
    step(ctx, "tool", "match_catalog", `${quote(said)} → ${first.name}`, "ok");
    step(ctx, "tool", "check_stock", `${first.name} · out of stock`, "blocked");
    subAsk(ctx, first, qty, acc, ids);
    return;
  }
  if (ids.length === 1) {
    step(ctx, "tool", "match_catalog", `${quote(said)} → ${first.name}`, "ok");
    step(ctx, "tool", "check_stock", `${first.name} · in stock`, "ok");
    addToCart(ctx, first, qty, acc);
    return;
  }
  step(
    ctx,
    "tool",
    "match_catalog",
    `${quote(said)} fits ${ids.length} items → ask the customer`,
    "info",
  );
  if (inStock.length < ids.length)
    step(
      ctx,
      "tool",
      "check_stock",
      `${ids.length - inStock.length} of ${ids.length} out of stock · not offered`,
      "info",
    );
  acc.asks.push({ kind: "which", subject: shown, qty, options: inStock });
}

function render(ctx: Ctx, acc: Acc, opts: { emptyText?: boolean } = {}) {
  const t = T(ctx);
  if (acc.added.length) say(ctx, t.added(acc.added));
  if (acc.updated.length) say(ctx, t.updated(acc.updated));
  if (acc.removed.length) say(ctx, t.removed(acc.removed));
  for (const b of acc.bad) say(ctx, b);
  if (acc.notFound.length) say(ctx, t.notFound(acc.notFound));
  if (acc.notInCart.length) say(ctx, t.notInCart(acc.notInCart));
  if (acc.notUnderstood) say(ctx, t.notUnderstood);
  if (ctx.state.cart.length) pushCart(ctx);
  else if (opts.emptyText) say(ctx, t.emptyCart);
  for (const name of acc.outOfStock) say(ctx, t.outOfStock(name));
  for (const ask of acc.asks) pushAsk(ctx, ask);
}

// A typed answer settles only the questions about the items it names; the other open questions stay.
function updateAsks(ctx: Ctx, lines: Line[], acc: Acc) {
  const named = new Set(lines.flatMap((l) => l.skuIds));
  const open = ctx.state.asks.filter(
    (a) =>
      !a.options.some((id) => named.has(id)) &&
      !(a.kind === "sub" && named.has(a.subject)),
  );
  acc.asks = [...open, ...acc.asks];
  ctx.state.asks = acc.asks;
}

function doAddItems(ctx: Ctx, lines: Line[]) {
  const acc = newAcc();
  for (const line of lines.slice(0, MAX_LINES)) {
    addLine(ctx, line.said, validIds(ctx, line), line.qty ?? 1, acc);
  }
  updateAsks(ctx, lines, acc);
  render(ctx, acc);
}

function doSetQty(ctx: Ctx, lines: Line[]) {
  const acc = newAcc();
  for (const line of lines.slice(0, MAX_LINES)) {
    const ids = validIds(ctx, line);
    const inCart = ids.find((id) => ctx.state.cart.some((l) => l.skuId === id));
    if (!inCart) {
      if (typeof line.qty === "number" && line.qty > 0) {
        addLine(ctx, line.said, ids, line.qty, acc);
      } else {
        step(
          ctx,
          "tool",
          "match_catalog",
          `${quote(line.said)} → not in cart`,
          "blocked",
        );
        acc.notInCart.push(echo(ctx, line.said));
      }
      continue;
    }
    const sku = SKU_BY_ID.get(inCart) as Sku;
    step(
      ctx,
      "tool",
      "match_catalog",
      `${quote(line.said)} → ${sku.name} (in cart)`,
      "ok",
    );
    if (line.qty === null || line.qty < 0) {
      step(
        ctx,
        "guard",
        "quantity",
        "no new quantity given · unchanged",
        "blocked",
      );
      acc.notUnderstood = true;
      continue;
    }
    if (line.qty === 0) {
      ctx.state.cart = ctx.state.cart.filter((l) => l.skuId !== sku.id);
      acc.removed.push(nameOf(ctx, sku));
      touchCart(ctx);
      continue;
    }
    const qty = roundQty(line.qty);
    if (!qtyAllowed(sku.unit, qty)) {
      step(
        ctx,
        "guard",
        "quantity",
        `${sku.name} ${qtyLabel(sku.unit, qty)} · not allowed`,
        "blocked",
      );
      acc.bad.push(T(ctx).badQty(nameOf(ctx, sku), sku.unit));
      continue;
    }
    const cartLine = ctx.state.cart.find((l) => l.skuId === sku.id);
    if (cartLine) cartLine.qty = qty;
    acc.updated.push(itemLabel(ctx, sku, qty));
    touchCart(ctx);
  }
  updateAsks(ctx, lines, acc);
  render(ctx, acc, { emptyText: true });
}

function doAskItem(ctx: Ctx, lines: Line[]) {
  const t = T(ctx);
  const notFound: string[] = [];
  const options: Array<{ skuId: string; qty: number; label: string }> = [];
  for (const line of lines.slice(0, MAX_LINES)) {
    const ids = validIds(ctx, line);
    if (ids.length === 0) {
      step(
        ctx,
        "tool",
        "match_catalog",
        `${quote(line.said)} → not in catalog`,
        "blocked",
      );
      notFound.push(echo(ctx, line.said));
      continue;
    }
    const offer = (sku: Sku) => {
      if (!options.some((o) => o.skuId === sku.id))
        options.push({ skuId: sku.id, qty: 1, label: optionLabel(ctx, sku) });
    };
    for (const id of ids) {
      const sku = SKU_BY_ID.get(id) as Sku;
      const inStock = !ctx.oos.has(id);
      step(
        ctx,
        "tool",
        "check_stock",
        `${sku.name} · ${inStock ? "in stock" : "out of stock"} · ${priceLabel(sku)}`,
        inStock ? "ok" : "blocked",
      );
      if (inStock) {
        say(ctx, t.info(nameOf(ctx, sku), t.price(sku), true));
        offer(sku);
        continue;
      }
      const acc = newAcc();
      subAsk(ctx, sku, 1, acc, ids);
      const subs = acc.asks[0]?.options ?? [];
      say(
        ctx,
        subs.length
          ? t.outOfStockWithSubs(nameOf(ctx, sku))
          : t.info(nameOf(ctx, sku), t.price(sku), false),
      );
      for (const sub of subs) offer(SKU_BY_ID.get(sub) as Sku);
    }
  }
  if (notFound.length) say(ctx, t.notFound(notFound));
  ctx.state.asks = [];
  if (options.length) ctx.reply.push({ type: "options", options });
  showCurrent(ctx);
}

function dropOutOfStock(ctx: Ctx): Acc | null {
  const gone = ctx.state.cart.filter((l) => ctx.oos.has(l.skuId));
  if (gone.length === 0) {
    step(
      ctx,
      "tool",
      "check_stock",
      `${ctx.state.cart.length} lines · all in stock`,
      "ok",
    );
    return null;
  }
  const acc = newAcc();
  const goneSkus = gone.map((l) => SKU_BY_ID.get(l.skuId) as Sku);
  step(
    ctx,
    "tool",
    "check_stock",
    `${goneSkus.map((s) => s.name).join(", ")} · went out of stock · removed`,
    "blocked",
  );
  ctx.state.cart = ctx.state.cart.filter((l) => !ctx.oos.has(l.skuId));
  touchCart(ctx);
  ctx.state.pending = null;
  for (const l of gone) subAsk(ctx, SKU_BY_ID.get(l.skuId) as Sku, l.qty, acc);
  // stockChanged already names every removed item, so no separate out-of-stock line.
  acc.outOfStock = [];
  ctx.state.asks = acc.asks;
  say(ctx, T(ctx).stockChanged(goneSkus.map((s) => nameOf(ctx, s))));
  return acc;
}

function doCheckout(ctx: Ctx) {
  const t = T(ctx);
  if (ctx.state.cart.length === 0) {
    step(ctx, "guard", "empty cart", "nothing to bill", "blocked");
    ctx.state.asks = [];
    say(ctx, t.emptyCart);
    return;
  }
  const gone = dropOutOfStock(ctx);
  if (gone) {
    render(ctx, gone, { emptyText: true });
    return;
  }
  const total = cartTotal(ctx.state.cart);
  step(
    ctx,
    "tool",
    "build_bill",
    `${ctx.state.cart.length} lines · total ₹${total} · computed in code`,
    "ok",
  );
  ctx.state.pending = {
    createdTurn: ctx.state.turn,
    createdAt: ctx.nowMs,
    total,
  };
  ctx.state.asks = [];
  step(
    ctx,
    "state",
    "bill",
    `shown on turn ${ctx.state.turn} · waiting for confirm`,
    "ok",
  );
  say(ctx, t.billReady);
  pushBill(ctx, ctx.state.turn);
}

function doConfirm(ctx: Ctx, token: number | null) {
  const t = T(ctx);
  const pending = ctx.state.pending;
  if (!pending) {
    if (ctx.state.cart.length) {
      step(
        ctx,
        "guard",
        "confirm",
        "no bill shown yet → showing the bill first",
        "blocked",
      );
      doCheckout(ctx);
    } else {
      step(
        ctx,
        "guard",
        "confirm",
        "cart is empty · nothing to confirm",
        "blocked",
      );
      say(ctx, t.emptyCart);
    }
    return;
  }
  if (ctx.nowMs - pending.createdAt > BILL_TTL_MS) {
    step(
      ctx,
      "guard",
      "confirm",
      "bill older than 10 minutes → fresh bill, not placed",
      "blocked",
    );
    ctx.state.pending = null;
    doCheckout(ctx);
    return;
  }
  if (token !== null && token !== pending.createdTurn) {
    step(
      ctx,
      "guard",
      "confirm",
      `tap is for bill ${token}, current bill is ${pending.createdTurn} → fresh bill`,
      "blocked",
    );
    ctx.state.pending = null;
    doCheckout(ctx);
    return;
  }
  if (pending.createdTurn >= ctx.state.turn) {
    step(
      ctx,
      "guard",
      "confirm",
      `bill from turn ${pending.createdTurn} · cannot confirm on turn ${ctx.state.turn}`,
      "blocked",
    );
    ctx.state.pending = null;
    doCheckout(ctx);
    return;
  }
  step(
    ctx,
    "guard",
    "confirm",
    `bill from turn ${pending.createdTurn} · confirming on turn ${ctx.state.turn}`,
    "ok",
  );
  const gone = dropOutOfStock(ctx);
  if (gone) {
    render(ctx, gone, { emptyText: true });
    return;
  }
  const lines: OrderLine[] = ctx.state.cart.map((l) => {
    const sku = SKU_BY_ID.get(l.skuId) as Sku;
    return {
      skuId: sku.id,
      name: sku.name,
      qty: l.qty,
      unit: sku.unit,
      price: sku.price,
      amount: lineAmount(sku, l.qty),
    };
  });
  const total = lines.reduce((s, l) => s + l.amount, 0);
  if (total !== pending.total) {
    step(
      ctx,
      "guard",
      "confirm",
      `total ₹${total} differs from bill ₹${pending.total} → fresh bill`,
      "blocked",
    );
    ctx.state.pending = null;
    doCheckout(ctx);
    return;
  }
  step(ctx, "tool", "place_order", "", "ok");
  const block: PlacedBlock = {
    type: "placed",
    title: t.placedTitle,
    shop: SHOP.name,
    orderId: "",
    lines: lineViews(ctx, ctx.state.cart),
    total,
    totalLabel: t.total,
    note: t.placedNote,
  };
  ctx.order = {
    input: {
      sessionId: ctx.sessionId,
      billKey: `${ctx.sessionId}:${pending.createdTurn}`,
      lines,
      total,
      lang: ctx.state.lang,
      nowMs: ctx.nowMs,
    },
    block,
    step: ctx.steps[ctx.steps.length - 1],
  };
  ctx.state.cart = [];
  ctx.state.asks = [];
  ctx.state.pending = null;
  ctx.cartTouched = true;
  say(ctx, t.placed);
  ctx.reply.push(block);
}

function doCancel(ctx: Ctx) {
  ctx.state.cart = [];
  ctx.state.asks = [];
  ctx.state.pending = null;
  ctx.cartTouched = true;
  say(ctx, T(ctx).cancelled);
}

function doNone(ctx: Ctx) {
  step(
    ctx,
    "guard",
    "scope",
    "off topic or instruction · no action taken",
    "blocked",
  );
  say(ctx, T(ctx).canDo);
  showCurrent(ctx);
}

function doTapAdd(ctx: Ctx, skuId: string, tapQty: number) {
  const t = T(ctx);
  const sku = SKU_BY_ID.get(skuId);
  if (!sku) {
    step(
      ctx,
      "guard",
      "unknown id",
      `${quote(skuId)} not in the catalog`,
      "blocked",
    );
    say(ctx, t.notUnderstood);
    showCurrent(ctx);
    return;
  }
  const askIdx = ctx.state.asks.findIndex((a) => a.options.includes(skuId));
  if (ctx.oos.has(skuId)) {
    step(ctx, "tool", "check_stock", `${sku.name} · out of stock`, "blocked");
    const acc = newAcc();
    subAsk(ctx, sku, tapQty, acc);
    if (askIdx >= 0) ctx.state.asks.splice(askIdx, 1);
    ctx.state.asks.push(...acc.asks);
    if (acc.outOfStock.length) say(ctx, t.outOfStock(nameOf(ctx, sku)));
    showCurrent(ctx);
    return;
  }
  step(ctx, "tool", "check_stock", `${sku.name} · in stock`, "ok");
  let qty = tapQty;
  if (!qtyAllowed(sku.unit, qty)) {
    step(
      ctx,
      "guard",
      "quantity",
      `${qtyLabel(sku.unit, qty)} not valid for ${sku.name} → 1`,
      "blocked",
    );
    qty = 1;
  }
  const acc = newAcc();
  const ok = addToCart(ctx, sku, qty, acc);
  if (ok && askIdx >= 0) ctx.state.asks.splice(askIdx, 1);
  render(ctx, acc);
  for (const ask of ctx.state.asks) pushAsk(ctx, ask);
}

async function handleTap(ctx: Ctx, tap: Tap) {
  step(ctx, "input", `button: ${tap.kind}`, "handled by code · no model call");
  switch (tap.kind) {
    case "add":
      doTapAdd(ctx, tap.skuId, tap.qty);
      return;
    case "checkout":
      doCheckout(ctx);
      return;
    case "confirm":
      doConfirm(ctx, tap.token);
      return;
    case "change": {
      if (ctx.state.pending)
        step(ctx, "state", "bill cleared", "customer wants a change", "info");
      ctx.state.pending = null;
      say(ctx, T(ctx).changeBill);
      if (ctx.state.cart.length) pushCart(ctx);
      else say(ctx, T(ctx).emptyCart);
      return;
    }
  }
}

async function handleText(ctx: Ctx, raw: string, parse: Parser) {
  const message = raw.trim();
  step(
    ctx,
    "input",
    "typed message",
    `${message.length} characters · sent to the model as untrusted data`,
  );
  const lang = detectLang(message, ctx.state.lang);
  if (message.length > MAX_CHARS) {
    ctx.steps[ctx.steps.length - 1].detail = `${message.length} characters`;
    step(
      ctx,
      "guard",
      "length",
      `over ${MAX_CHARS} characters · not sent to the model`,
      "blocked",
    );
    ctx.state.lang = lang;
    say(ctx, T(ctx).tooLong);
    showCurrent(ctx);
    ctx.save = false;
    return;
  }
  if (message.length === 0) {
    step(
      ctx,
      "guard",
      "empty message",
      "nothing to send to the model",
      "blocked",
    );
    say(ctx, T(ctx).canDo);
    showCurrent(ctx);
    ctx.save = false;
    return;
  }
  let result: ParseResult;
  try {
    result = await parse({
      cart: ctx.state.cart,
      billShown: ctx.state.pending !== null,
      message,
    });
  } catch (error) {
    step(
      ctx,
      "model",
      "parse failed",
      error instanceof Error ? error.name : "unknown error",
      "error",
    );
    ctx.state.lang = lang;
    say(ctx, T(ctx).modelFailed);
    showCurrent(ctx);
    ctx.save = false;
    ctx.failed = "model";
    return;
  }
  const parsed = result.parsed;
  let lines = parsed.lines ?? [];
  step(
    ctx,
    "model",
    `action: ${parsed.action}`,
    `${lines.length} ${lines.length === 1 ? "line" : "lines"} · ${result.model}${result.provider ? ` via ${result.provider}` : ""} · ${result.ms} ms`,
    "ok",
  );

  ctx.state.lang = lang;
  step(
    ctx,
    "guard",
    "language",
    lang === parsed.lang
      ? `${lang} · checked in code`
      : `model said ${parsed.lang} → ${lang} · checked in code`,
    lang === parsed.lang ? "ok" : "blocked",
  );

  let action: Action = parsed.action;
  if ((action === "confirm" || action === "checkout") && lines.length > 0) {
    step(
      ctx,
      "guard",
      "action adjusted",
      `${action} with items in the message → add_items`,
      "blocked",
    );
    action = "add_items";
  }
  if (action === "cancel" && lines.length > 0) {
    step(
      ctx,
      "guard",
      "action adjusted",
      "cancel naming items → remove only those items",
      "blocked",
    );
    action = "set_qty";
    lines = lines.map((l) => ({ ...l, qty: 0 }));
  }
  if (
    (action === "add_items" || action === "set_qty" || action === "ask_item") &&
    lines.length === 0
  ) {
    step(
      ctx,
      "guard",
      "action adjusted",
      `${action} with no items → none`,
      "blocked",
    );
    action = "none";
  }
  step(
    ctx,
    "guard",
    "control",
    `${action} is run by code, not by the model`,
    "ok",
  );

  switch (action) {
    case "add_items":
      doAddItems(ctx, lines);
      return;
    case "set_qty":
      doSetQty(ctx, lines);
      return;
    case "ask_item":
      doAskItem(ctx, lines);
      return;
    case "checkout":
      doCheckout(ctx);
      return;
    case "confirm":
      doConfirm(ctx, null);
      return;
    case "cancel":
      doCancel(ctx);
      return;
    case "none":
      doNone(ctx);
      return;
  }
}

export async function runTurn(
  sessionId: string,
  input: TurnInput,
  parse: Parser,
  nowMs = Date.now(),
): Promise<TurnResult> {
  const steps: Step[] = [];
  let reply: Block[] = [];
  let lang: Lang = "hinglish";
  let failed: TurnResult["failed"];
  try {
    const [loaded, oos] = await Promise.all([
      loadSession(sessionId),
      getOutOfStock(),
    ]);
    const ctx: Ctx = {
      sessionId,
      message: input.type === "text" ? input.text : "",
      state: structuredClone(loaded.state),
      oos,
      steps,
      reply,
      nowMs,
      save: true,
      cartTouched: false,
    };
    lang = ctx.state.lang;
    ctx.state.turn += 1;
    if (input.type === "text") await handleText(ctx, input.text, parse);
    else await handleTap(ctx, input.tap);
    lang = ctx.state.lang;
    if (ctx.cartTouched) {
      step(
        ctx,
        "state",
        "cart",
        ctx.state.cart.length
          ? `${ctx.state.cart.length} ${ctx.state.cart.length === 1 ? "item" : "items"} · ₹${cartTotal(ctx.state.cart)}`
          : "empty",
        "ok",
      );
    }
    failed = ctx.failed;
    if (ctx.save) {
      let saved: boolean;
      if (ctx.order) {
        const { input: orderInput, block, step: placeStep } = ctx.order;
        const order = await saveSessionWithOrder(
          sessionId,
          loaded.state,
          ctx.state,
          loaded.version,
          nowMs,
          orderInput,
        );
        saved = order !== null;
        if (order) {
          ctx.state.lastOrderId = order.id;
          block.orderId = order.id;
          placeStep.detail = `order ${order.id} · ₹${order.total} · written to the shop board`;
        }
      } else {
        saved = await saveSession(sessionId, ctx.state, loaded.version, nowMs);
      }
      if (!saved)
        return {
          turn: { id: 0, input, reply: [], steps, createdAt: nowMs },
          conflict: true,
        };
    }
  } catch (error) {
    steps.push({
      kind: "tool",
      label: "database",
      detail: `${error instanceof Error ? error.name : "error"} · nothing changed`,
      status: "error",
    });
    reply = [{ type: "text", text: templates(lang).dbFailed }];
    failed = "db";
  }
  const turn = { input, reply, steps, createdAt: nowMs };
  try {
    return { turn: await recordTurn(sessionId, turn), conflict: false, failed };
  } catch {
    return { turn: { ...turn, id: 0 }, conflict: false, failed };
  }
}
