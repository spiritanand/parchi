import { desc, eq } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { db, schema } from "@/db";
import type { OrderLine } from "@/db/schema";

const orderCode = customAlphabet("23456789ABCDEFGHJKLMNPQRSTUVWXYZ", 5);

export const PHONE_SESSION_PREFIX = "tel-";

export type Order = typeof schema.orders.$inferSelect;
export type OrderInput = {
  id?: string;
  sessionId: string;
  billKey: string;
  lines: OrderLine[];
  total: number;
  lang: string;
  nowMs: number;
};

// The unique bill key makes a double confirm of the same bill place one order, not two.
export const newOrderId = () => orderCode();

export async function createOrder(input: OrderInput): Promise<Order> {
  await db
    .insert(schema.orders)
    .values({
      id: input.id ?? orderCode(),
      sessionId: input.sessionId,
      billKey: input.billKey,
      phone: input.sessionId.startsWith(PHONE_SESSION_PREFIX)
        ? input.sessionId.slice(PHONE_SESSION_PREFIX.length)
        : null,
      lines: input.lines,
      total: input.total,
      lang: input.lang,
      status: "new",
      createdAt: input.nowMs,
    })
    .onConflictDoNothing({ target: schema.orders.billKey });
  const [row] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.billKey, input.billKey));
  return row;
}

export async function listOrders(): Promise<Order[]> {
  return db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt));
}

export async function setOrderStatus(id: string, status: "new" | "packed") {
  await db
    .update(schema.orders)
    .set({ status })
    .where(eq(schema.orders.id, id));
}
