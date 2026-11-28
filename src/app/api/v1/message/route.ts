import { z } from "zod";
import { runTurn } from "@/lib/agent/engine";
import { parseTurn } from "@/lib/agent/model";
import type { Block, TurnInput } from "@/lib/agent/types";
import { PHONE_SESSION_PREFIX } from "@/lib/orders";

const bodySchema = z.union([
  z.object({ phone: z.string(), message: z.string().min(1).max(500) }),
  z.object({ phone: z.string(), confirm: z.number().int().min(0) }),
]);

function normalisePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return null;
}

function shape(blocks: Block[]) {
  const texts: string[] = [];
  const options: Array<{ sku: string; qty: number; label: string }> = [];
  let cart: unknown = null;
  let bill: unknown = null;
  let order: unknown = null;
  for (const block of blocks) {
    if (block.type === "text") texts.push(block.text);
    else if (block.type === "options")
      for (const o of block.options)
        options.push({ sku: o.skuId, qty: o.qty, label: o.label });
    else if (block.type === "cart")
      cart = { lines: block.lines, total: block.total };
    else if (block.type === "bill")
      bill = {
        lines: block.lines,
        total: block.total,
        confirm_token: block.token,
      };
    else if (block.type === "placed")
      order = { id: block.orderId, lines: block.lines, total: block.total };
  }
  return { reply: texts.join("\n"), options, cart, bill, order };
}

export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return Response.json(
      {
        error: "invalid_input",
        expected:
          '{"phone": "9876543210", "message": "2 kilo aata aur ek Amul butter"} or {"phone": "9876543210", "confirm": <confirm_token>}',
      },
      { status: 400 },
    );
  const phone = normalisePhone(body.data.phone);
  if (!phone)
    return Response.json(
      { error: "invalid_phone", expected: "a 10-digit Indian mobile number" },
      { status: 400 },
    );

  const input: TurnInput =
    "message" in body.data
      ? { type: "text", text: body.data.message }
      : { type: "tap", tap: { kind: "confirm", token: body.data.confirm } };
  const result = await runTurn(
    `${PHONE_SESSION_PREFIX}${phone}`,
    input,
    parseTurn,
  );
  if (result.conflict)
    return Response.json({ error: "busy_retry" }, { status: 409 });
  if (result.failed === "model")
    return Response.json(
      {
        error: "model_unavailable",
        detail:
          "The message could not be read right now and nothing changed. Send the same message again in a few seconds.",
      },
      { status: 503 },
    );
  if (result.failed === "db")
    return Response.json(
      {
        error: "server_error",
        detail:
          "The shop's database could not be reached. Send the same message again in a few seconds.",
      },
      { status: 503 },
    );

  const shaped = shape(result.turn.reply);
  return Response.json({
    ...shaped,
    next: shaped.order
      ? "Order placed. The shop has it."
      : shaped.bill
        ? "To place this order, POST again with the same phone and the confirm_token as `confirm`."
        : shaped.options.length
          ? "Reply with a message naming one of the options."
          : "Send more items, or send a message asking for the bill.",
  });
}
