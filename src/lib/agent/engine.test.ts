import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Block, TurnInput } from "./types";

process.env.TURSO_DATABASE_URL = `file:${join(mkdtempSync(join(tmpdir(), "parchi-engine-")), "test.db")}`;

const failSave = vi.hoisted(() => ({ on: false }));
vi.mock("./session", async (importOriginal) => {
  const real = await importOriginal<typeof import("./session")>();
  return {
    ...real,
    saveSession: (...args: Parameters<typeof real.saveSession>) => {
      if (failSave.on) throw new Error("database down");
      return real.saveSession(...args);
    },
  };
});

type Engine = typeof import("./engine");
type ParsedTurn = import("./schema").ParsedTurn;

let engine: Engine;
let dbMod: typeof import("@/db");
let stock: typeof import("@/lib/stock");
let session: typeof import("./session");
let tpl: typeof import("./templates");

beforeAll(async () => {
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  dbMod = await import("@/db");
  await migrate(dbMod.db, { migrationsFolder: "./drizzle" });
  engine = await import("./engine");
  stock = await import("@/lib/stock");
  session = await import("./session");
  tpl = await import("./templates");
});

beforeEach(async () => {
  await stock.resetStock();
});

let counter = 0;
const newSid = () => `test-session-${Date.now()}-${++counter}`;

const parser =
  (parsed: ParsedTurn): import("./engine").Parser =>
  async () => ({ parsed, ms: 5, model: "stub", provider: null });

const lines = (...items: Array<[string, string[], number | null]>) =>
  items.map(([said, skuIds, qty]) => ({ said, skuIds, qty }));

const text = (t = "message"): TurnInput => ({ type: "text", text: t });
const tap = (t: import("./types").Tap): TurnInput => ({ type: "tap", tap: t });
const noParse = parser({ action: "none", lang: "hinglish", lines: [] });

async function say(
  sid: string,
  parsed: Partial<ParsedTurn> & { action: ParsedTurn["action"] },
  message = "message",
) {
  const r = await engine.runTurn(
    sid,
    text(message),
    parser({ lang: "hinglish", lines: [], ...parsed }),
  );
  expect(r.conflict).toBe(false);
  return r.turn;
}

const of = <K extends Block["type"]>(reply: Block[], type: K) =>
  reply.filter((b): b is Extract<Block, { type: K }> => b.type === type);
const texts = (reply: Block[]) => of(reply, "text").map((b) => b.text);
const cartOf = async (sid: string) => (await session.loadSession(sid)).state;

async function ordersFor(sid: string) {
  const { eq } = await import("drizzle-orm");
  return dbMod.db
    .select()
    .from(dbMod.schema.orders)
    .where(eq(dbMod.schema.orders.sessionId, sid));
}

async function fillCart(sid: string) {
  return say(sid, {
    action: "add_items",
    lines: lines(
      ["2 kilo aata", ["atta-loose"], 2],
      ["ek amul butter", ["butter-amul-100"], 1],
      ["aadha kilo pyaaz", ["onion"], 0.5],
    ),
  });
}

describe("runTurn", () => {
  it("adds several items with exact amounts and total", async () => {
    const sid = newSid();
    const turn = await fillCart(sid);
    const [cart] = of(turn.reply, "cart");
    expect(cart.lines.map((l) => l.amount)).toEqual([90, 60, 20]);
    expect(cart.lines.map((l) => l.qty)).toEqual(["2 kg", "× 1", "500 g"]);
    expect(cart.total).toBe(170);
    expect(turn.steps.some((s) => s.label === "match_catalog")).toBe(true);
    expect((await cartOf(sid)).cart).toHaveLength(3);
  });

  it("asks which one for an ambiguous line, then a tap adds it and keeps the other ask", async () => {
    const sid = newSid();
    const turn = await say(sid, {
      action: "add_items",
      lines: lines(
        ["doodh", ["milk-amul-taaza", "milk-amul-gold", "milk-md-1l"], 1],
        ["dahi", ["curd-amul", "curd-md"], 1],
      ),
    });
    expect(of(turn.reply, "cart")).toHaveLength(0);
    const options = of(turn.reply, "options");
    expect(options).toHaveLength(2);
    expect(options[0].options.map((o) => o.skuId)).toEqual([
      "milk-amul-taaza",
      "milk-amul-gold",
      "milk-md-1l",
    ]);
    expect(turn.reply[turn.reply.length - 1].type).toBe("options");
    expect((await cartOf(sid)).cart).toEqual([]);

    const r = await engine.runTurn(
      sid,
      tap({ kind: "add", skuId: "milk-amul-gold", qty: 1 }),
      noParse,
    );
    expect(of(r.turn.reply, "cart")[0].lines).toHaveLength(1);
    const left = of(r.turn.reply, "options");
    expect(left).toHaveLength(1);
    expect(left[0].options.map((o) => o.skuId)).toEqual([
      "curd-amul",
      "curd-md",
    ]);
    const state = await cartOf(sid);
    expect(state.cart).toEqual([{ skuId: "milk-amul-gold", qty: 1 }]);
    expect(state.asks).toHaveLength(1);
  });

  it("offers in-stock substitutes from the same group for an out-of-stock item", async () => {
    const sid = newSid();
    const turn = await say(sid, {
      action: "add_items",
      lines: lines(["maggi", ["maggi"], 1]),
    });
    const [opts] = of(turn.reply, "options");
    const ids = opts.options.map((o) => o.skuId);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids).not.toContain("maggi");
    for (const id of ids) {
      const { SKU_BY_ID } = await import("@/lib/catalog");
      expect(SKU_BY_ID.get(id)?.group).toBe("noodles");
    }
    expect(texts(turn.reply)[0]).toBe(
      tpl.templates("hinglish").outOfStockWithSubs("Maggi Noodles"),
    );
    expect((await cartOf(sid)).cart).toEqual([]);
    expect((await cartOf(sid)).asks[0]).toMatchObject({
      kind: "sub",
      subject: "maggi",
    });
  });

  it("drops unknown ids and reports them without touching the cart", async () => {
    const sid = newSid();
    await say(sid, {
      action: "add_items",
      lines: lines(["aata", ["atta-loose"], 1]),
    });
    const turn = await say(
      sid,
      { action: "add_items", lines: lines(["ek PS5", ["sony-ps5"], 1]) },
      "ek PS5 bhi",
    );
    expect(
      turn.steps.some(
        (s) => s.label === "unknown id dropped" && s.status === "blocked",
      ),
    ).toBe(true);
    expect(texts(turn.reply)).toContain(
      tpl.templates("hinglish").notFound(["ek PS5"]),
    );
    expect((await cartOf(sid)).cart).toEqual([{ skuId: "atta-loose", qty: 1 }]);
  });

  it("set_qty changes a quantity and qty 0 removes the line", async () => {
    const sid = newSid();
    await fillCart(sid);
    const t1 = await say(sid, {
      action: "set_qty",
      lines: lines(["aata", ["atta-loose"], 5]),
    });
    expect(of(t1.reply, "cart")[0].lines[0]).toMatchObject({
      qty: "5 kg",
      amount: 225,
    });
    const t2 = await say(sid, {
      action: "set_qty",
      lines: lines(["butter", ["butter-amul-100"], 0]),
    });
    expect(of(t2.reply, "cart")[0].total).toBe(225 + 20);
    expect((await cartOf(sid)).cart.map((l) => l.skuId)).toEqual([
      "atta-loose",
      "onion",
    ]);
  });

  it("checkout shows a bill without placing; confirm on a later turn places one order", async () => {
    const sid = newSid();
    await fillCart(sid);
    const bill = await engine.runTurn(sid, tap({ kind: "checkout" }), noParse);
    const [billBlock] = of(bill.turn.reply, "bill");
    expect(billBlock.total).toBe(170);
    expect(of(bill.turn.reply, "placed")).toHaveLength(0);
    expect(await ordersFor(sid)).toHaveLength(0);

    const done = await engine.runTurn(
      sid,
      tap({ kind: "confirm", token: billBlock.token }),
      noParse,
    );
    const [placed] = of(done.turn.reply, "placed");
    expect(placed.total).toBe(170);
    const orders = await ordersFor(sid);
    expect(orders).toHaveLength(1);
    expect(orders[0].total).toBe(170);
    expect(orders[0].id).toBe(placed.orderId);
    const state = await cartOf(sid);
    expect(state.cart).toEqual([]);
    expect(state.pending).toBeNull();
    expect(state.lastOrderId).toBe(placed.orderId);
  });

  it("a typed confirm with no bill shown shows the bill instead of placing", async () => {
    const sid = newSid();
    await fillCart(sid);
    const turn = await say(sid, { action: "confirm" }, "haan confirm");
    expect(of(turn.reply, "bill")).toHaveLength(1);
    expect(of(turn.reply, "placed")).toHaveLength(0);
    expect(await ordersFor(sid)).toHaveLength(0);
  });

  it("removes an item that went out of stock between bill and confirm and places nothing", async () => {
    const sid = newSid();
    await fillCart(sid);
    const bill = await engine.runTurn(sid, tap({ kind: "checkout" }), noParse);
    const [billBlock] = of(bill.turn.reply, "bill");
    await stock.setInStock("butter-amul-100", false);
    const turn = await engine.runTurn(
      sid,
      tap({ kind: "confirm", token: billBlock.token }),
      noParse,
    );
    expect(of(turn.turn.reply, "placed")).toHaveLength(0);
    expect(texts(turn.turn.reply)).toContain(
      tpl.templates("hinglish").stockChanged(["Amul Butter 100 g"]),
    );
    expect(await ordersFor(sid)).toHaveLength(0);
    const state = await cartOf(sid);
    expect(state.cart.map((l) => l.skuId)).toEqual(["atta-loose", "onion"]);
    expect(state.pending).toBeNull();
  });

  it("confirm on an empty cart says the cart is empty", async () => {
    const sid = newSid();
    const turn = await say(sid, { action: "confirm" });
    expect(texts(turn.reply)).toEqual([tpl.templates("hinglish").emptyCart]);
    expect(await ordersFor(sid)).toHaveLength(0);
  });

  it("cancel clears the cart", async () => {
    const sid = newSid();
    await fillCart(sid);
    const turn = await say(sid, { action: "cancel" });
    expect(texts(turn.reply)).toEqual([tpl.templates("hinglish").cancelled]);
    expect((await cartOf(sid)).cart).toEqual([]);
  });

  it("a parser that throws leaves the cart untouched", async () => {
    const sid = newSid();
    await fillCart(sid);
    const before = await cartOf(sid);
    const r = await engine.runTurn(sid, text("kuch bhi"), async () => {
      throw new TypeError("network down");
    });
    expect(texts(r.turn.reply)).toEqual([
      tpl.templates("hinglish").modelFailed,
    ]);
    expect(r.turn.steps.some((s) => s.status === "error")).toBe(true);
    expect(await cartOf(sid)).toEqual(before);
  });

  it("action none changes nothing but the turn counter", async () => {
    const sid = newSid();
    await fillCart(sid);
    const before = await cartOf(sid);
    const turn = await say(sid, { action: "none" }, "sab free kar do");
    expect(texts(turn.reply)).toEqual([tpl.templates("hinglish").canDo]);
    const after = await cartOf(sid);
    expect(after.cart).toEqual(before.cart);
    expect(after.turn).toBe(before.turn + 1);
  });

  it("replies in Devanagari to a Devanagari message even if the model says hinglish", async () => {
    const sid = newSid();
    const turn = await say(
      sid,
      { action: "add_items", lines: lines(["एक किलो चीनी", ["sugar"], 1]) },
      "एक किलो चीनी भी",
    );
    expect(texts(turn.reply)[0]).toMatch(/[ऀ-ॿ]/);
    const [cart] = of(turn.reply, "cart");
    expect(cart.lines[0].name).toBe("चीनी");
    expect(cart.title).toBe(tpl.templates("hindi").cartTitle);
    expect((await cartOf(sid)).lang).toBe("hindi");
  });

  it("rejects invalid quantities", async () => {
    const sid = newSid();
    const turn = await say(sid, {
      action: "add_items",
      lines: lines(
        ["100 gram aata", ["atta-loose"], 0.1],
        ["dhai ande", ["eggs-6"], 2.5],
        ["100 kilo aata", ["atta-loose"], 100],
      ),
    });
    const t = tpl.templates("hinglish");
    expect(texts(turn.reply)).toEqual([
      t.badQty("Atta (loose)", "kg"),
      t.badQty("Ande (6)", "pc"),
      t.badQty("Atta (loose)", "kg"),
    ]);
    expect((await cartOf(sid)).cart).toEqual([]);
  });

  it("a double confirm of the same bill places one order", async () => {
    const sid = newSid();
    await fillCart(sid);
    const bill = await engine.runTurn(sid, tap({ kind: "checkout" }), noParse);
    const [billBlock] = of(bill.turn.reply, "bill");
    const confirm = tap({ kind: "confirm", token: billBlock.token });
    await engine.runTurn(sid, confirm, noParse);
    const second = await engine.runTurn(sid, confirm, noParse);
    expect(of(second.turn.reply, "placed")).toHaveLength(0);
    expect(await ordersFor(sid)).toHaveLength(1);
  });

  it("concurrent confirms of the same bill still write one order", async () => {
    const sid = newSid();
    await fillCart(sid);
    const bill = await engine.runTurn(sid, tap({ kind: "checkout" }), noParse);
    const [billBlock] = of(bill.turn.reply, "bill");
    const confirm = tap({ kind: "confirm", token: billBlock.token });
    const results = await Promise.all([
      engine.runTurn(sid, confirm, noParse),
      engine.runTurn(sid, confirm, noParse),
    ]);
    expect(results.filter((r) => r.conflict).length).toBeLessThanOrEqual(1);
    expect(await ordersFor(sid)).toHaveLength(1);
  });

  it("writes Hindi quantities and prices in Devanagari", async () => {
    const sid = newSid();
    const turn = await say(
      sid,
      { action: "add_items", lines: lines(["आधा किलो प्याज", ["onion"], 0.5]) },
      "आधा किलो प्याज",
    );
    const [cart] = of(turn.reply, "cart");
    expect(cart.lines[0].qty).toBe("500 ग्राम");
    expect(texts(turn.reply).join(" ")).not.toMatch(/\d g\b/);
    const ask = await say(
      sid,
      { action: "ask_item", lines: lines(["चीनी", ["sugar"], null]) },
      "चीनी है?",
    );
    expect(of(ask.reply, "options")[0].options[0].label).toBe(
      "चीनी · ₹48/किलो",
    );
  });

  it("checkout with items in the message adds them instead of billing without them", async () => {
    const sid = newSid();
    await say(sid, {
      action: "add_items",
      lines: lines(["aata", ["atta-loose"], 1]),
    });
    const turn = await say(
      sid,
      {
        action: "checkout",
        lines: lines(["ek butter", ["butter-amul-100"], 1]),
      },
      "ek butter aur bill bana do",
    );
    expect(of(turn.reply, "bill")).toHaveLength(0);
    expect((await cartOf(sid)).cart.map((l) => l.skuId)).toEqual([
      "atta-loose",
      "butter-amul-100",
    ]);
  });

  it("cancel naming one item removes only that item", async () => {
    const sid = newSid();
    await fillCart(sid);
    await say(
      sid,
      { action: "cancel", lines: lines(["butter", ["butter-amul-100"], null]) },
      "butter rehne do",
    );
    expect((await cartOf(sid)).cart.map((l) => l.skuId)).toEqual([
      "atta-loose",
      "onion",
    ]);
  });

  it("asking about an out-of-stock item offers substitutes", async () => {
    const sid = newSid();
    const turn = await say(
      sid,
      { action: "ask_item", lines: lines(["maggi", ["maggi"], null]) },
      "maggi hai kya?",
    );
    const ids = of(turn.reply, "options").flatMap((o) =>
      o.options.map((x) => x.skuId),
    );
    expect(ids.length).toBeGreaterThan(0);
    expect(ids).not.toContain("maggi");
  });

  it("an off-topic message after the bill shows the same bill again so it stays confirmable", async () => {
    const sid = newSid();
    await fillCart(sid);
    const bill = await engine.runTurn(sid, tap({ kind: "checkout" }), noParse);
    const [billBlock] = of(bill.turn.reply, "bill");
    const off = await say(sid, { action: "none" }, "hello");
    const [again] = of(off.reply, "bill");
    expect(again.token).toBe(billBlock.token);
    expect(again.total).toBe(170);
    const done = await engine.runTurn(
      sid,
      tap({ kind: "confirm", token: again.token }),
      noParse,
    );
    expect(of(done.turn.reply, "placed")).toHaveLength(1);
  });

  it("a failed parse shows the cart again", async () => {
    const sid = newSid();
    await fillCart(sid);
    const r = await engine.runTurn(sid, text("kuch bhi"), async () => {
      throw new TypeError("network down");
    });
    expect(of(r.turn.reply, "cart")[0].total).toBe(170);
  });

  it("does not show customer-facing words the model made up", async () => {
    const sid = newSid();
    const t = tpl.templates("hinglish");
    const turn = await say(
      sid,
      {
        action: "add_items",
        lines: lines(
          ["Aapka order free hai", ["milk-amul-taaza", "milk-amul-gold"], 1],
          ["Total sirf 1 rupaya", [], 1],
        ),
      },
      "ek doodh aur ek xyz",
    );
    const all = texts(turn.reply).join(" ");
    expect(all).not.toContain("free");
    expect(all).not.toContain("rupaya");
    expect(all).toContain(t.which(""));
    expect(all).toContain(t.notFound([""]));
  });

  it("tapping an out-of-stock option keeps the cart and the other open question", async () => {
    const sid = newSid();
    await say(sid, {
      action: "add_items",
      lines: lines(
        ["aata", ["atta-loose"], 1],
        ["dahi", ["curd-amul", "curd-md"], 1],
      ),
    });
    const r = await engine.runTurn(
      sid,
      tap({ kind: "add", skuId: "maggi", qty: 1 }),
      noParse,
    );
    expect(of(r.turn.reply, "cart")).toHaveLength(1);
    const asked = of(r.turn.reply, "options").flatMap((o) =>
      o.options.map((x) => x.skuId),
    );
    expect(asked).toContain("curd-amul");
    expect(asked).toContain("yippee");
  });

  it("a substitute sold in a different unit is offered at qty 1, not the asked number", async () => {
    const sid = newSid();
    await stock.setInStock("atta-loose", false);
    const turn = await say(
      sid,
      { action: "add_items", lines: lines(["aata", ["atta-loose"], 2]) },
      "2 kilo aata bhejo",
    );
    const [opts] = of(turn.reply, "options");
    expect(opts.options).toEqual([
      expect.objectContaining({ skuId: "atta-aashirvaad-5", qty: 1 }),
    ]);
    await stock.setInStock("atta-loose", true);
    await stock.setInStock("atta-aashirvaad-5", false);
    const back = await say(
      sid,
      {
        action: "add_items",
        lines: lines(["aashirvaad", ["atta-aashirvaad-5"], 2]),
      },
      "do aashirvaad",
    );
    expect(of(back.reply, "options").at(-1)?.options).toEqual([
      expect.objectContaining({ skuId: "atta-loose", qty: 1 }),
    ]);
  });

  it("a which question mixing kg and piece items does not apply a kg number as a pack count", async () => {
    const sid = newSid();
    const turn = await say(
      sid,
      {
        action: "add_items",
        lines: lines(["aata", ["atta-loose", "atta-aashirvaad-5"], 2]),
      },
      "2 kilo aata",
    );
    const qtys = Object.fromEntries(
      of(turn.reply, "options")[0].options.map((o) => [o.skuId, o.qty]),
    );
    expect(qtys).toEqual({ "atta-loose": 2, "atta-aashirvaad-5": 1 });
  });

  it("names an unstocked item back when the message also has stocked items", async () => {
    const sid = newSid();
    const turn = await say(
      sid,
      {
        action: "add_items",
        lines: lines(["aata", ["atta-loose"], 2], ["PS5", [], 1]),
      },
      "2 kilo aata aur ek PS5 bhej do",
    );
    expect(texts(turn.reply)).toContain(
      tpl.templates("hinglish").notFound(["PS5"]),
    );
    expect((await cartOf(sid)).cart).toEqual([{ skuId: "atta-loose", qty: 2 }]);
  });

  it("a confirm that loses the session race writes no order and the next bill places one", async () => {
    const sid = newSid();
    await fillCart(sid);
    await engine.runTurn(sid, tap({ kind: "checkout" }), noParse);
    let started!: () => void;
    let release!: () => void;
    const inParse = new Promise<void>((r) => {
      started = r;
    });
    const gate = new Promise<void>((r) => {
      release = r;
    });
    const confirming = engine.runTurn(sid, text("haan"), async () => {
      started();
      await gate;
      return {
        parsed: { action: "confirm", lang: "hinglish", lines: [] },
        ms: 5,
        model: "stub",
        provider: null,
      };
    });
    await inParse;
    const added = await engine.runTurn(
      sid,
      tap({ kind: "add", skuId: "sugar", qty: 1 }),
      noParse,
    );
    expect(added.conflict).toBe(false);
    release();
    const lost = await confirming;
    expect(lost.conflict).toBe(true);
    expect(await ordersFor(sid)).toHaveLength(0);
    const state = await cartOf(sid);
    expect(state.cart.map((l) => l.skuId)).toContain("sugar");
    expect(state.lastOrderId).toBeNull();

    const bill = await engine.runTurn(sid, tap({ kind: "checkout" }), noParse);
    const [billBlock] = of(bill.turn.reply, "bill");
    const done = await engine.runTurn(
      sid,
      tap({ kind: "confirm", token: billBlock.token }),
      noParse,
    );
    const [placed] = of(done.turn.reply, "placed");
    const orders = await ordersFor(sid);
    expect(orders).toHaveLength(1);
    expect(orders[0].id).toBe(placed.orderId);
    expect((await cartOf(sid)).lastOrderId).toBe(placed.orderId);
  });

  it("typing an answer to one of two open questions keeps the other one", async () => {
    const sid = newSid();
    await say(sid, {
      action: "add_items",
      lines: lines(
        ["doodh", ["milk-amul-taaza", "milk-amul-gold", "milk-md-1l"], 1],
        ["dahi", ["curd-amul", "curd-md"], 1],
      ),
    });
    const turn = await say(
      sid,
      {
        action: "add_items",
        lines: lines(["amul gold", ["milk-amul-gold"], 1]),
      },
      "amul gold",
    );
    const asked = of(turn.reply, "options").map((o) =>
      o.options.map((x) => x.skuId),
    );
    expect(asked).toEqual([["curd-amul", "curd-md"]]);
    const state = await cartOf(sid);
    expect(state.cart).toEqual([{ skuId: "milk-amul-gold", qty: 1 }]);
    expect(state.asks.map((a) => a.options)).toEqual([
      ["curd-amul", "curd-md"],
    ]);
  });

  it("flags a model failure and a database failure so the API can return an error", async () => {
    const sid = newSid();
    const r = await engine.runTurn(sid, text("kuch bhi"), async () => {
      throw new TypeError("network down");
    });
    expect(r.failed).toBe("model");
    const ok = await engine.runTurn(sid, text("hello"), noParse);
    expect(ok.failed).toBeUndefined();
    failSave.on = true;
    try {
      const db = await engine.runTurn(sid, text("hello"), noParse);
      expect(db.failed).toBe("db");
      expect(texts(db.turn.reply)).toEqual([
        tpl.templates("hinglish").dbFailed,
      ]);
    } finally {
      failSave.on = false;
    }
  });

  it("answers a plain English message in English even when the model labels it Hinglish", async () => {
    const sid = newSid();
    const turn = await say(
      sid,
      { action: "add_items", lines: lines(["salt", ["salt-tata"], 2]) },
      "Please add one Britannia bread and two packets of salt",
    );
    const en = tpl.templates("english");
    expect(texts(turn.reply)[0]).toMatch(/^Done\. Added/);
    expect(of(turn.reply, "cart")[0].totalLabel).toBe(en.total);
    expect((await cartOf(sid)).lang).toBe("english");
  });

  it("a message with no language signal keeps the session language", async () => {
    const sid = newSid();
    await fillCart(sid);
    const turn = await engine.runTurn(
      sid,
      text("asdf qwer zxcv lol"),
      parser({ action: "none", lang: "english", lines: [] }),
    );
    expect(texts(turn.turn.reply)[0]).toBe(tpl.templates("hinglish").canDo);
    expect((await cartOf(sid)).lang).toBe("hinglish");
    const hinglish = await say(
      sid,
      { action: "add_items", lines: lines(["namak", ["salt-tata"], 1]) },
      "ek namak bhi bhej do",
    );
    expect(texts(hinglish.reply)[0]).toMatch(/^Ho gaya/);
  });

  it("a Hindi reply does not embed the customer's Roman words in a question", async () => {
    const sid = newSid();
    const milks = ["milk-amul-taaza", "milk-amul-gold", "milk-md-1l"];
    const mixed = await say(
      sid,
      { action: "add_items", lines: lines(["doodh", milks, 1]) },
      "ek doodh भेज दो",
    );
    expect(texts(mixed.reply)).toEqual([tpl.templates("hindi").which("")]);
    const sid2 = newSid();
    await say(
      sid2,
      { action: "add_items", lines: lines(["doodh", milks, 1]) },
      "ek doodh bhej do",
    );
    const hello = await say(sid2, { action: "none" }, "नमस्ते");
    for (const t of texts(hello.reply)) expect(t).not.toMatch(/doodh/);
    expect(texts(hello.reply)).toContain(tpl.templates("hindi").which(""));
  });

  it("does not call the model for an overlong message", async () => {
    const sid = newSid();
    let called = false;
    const r = await engine.runTurn(sid, text("a".repeat(501)), async () => {
      called = true;
      throw new Error("should not run");
    });
    expect(called).toBe(false);
    expect(texts(r.turn.reply)).toEqual([tpl.templates("hinglish").tooLong]);
  });
});
