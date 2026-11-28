import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { CATALOG, DEFAULT_OUT_OF_STOCK } from "./catalog";

const defaults = () =>
  CATALOG.map((s) => ({
    skuId: s.id,
    inStock: !DEFAULT_OUT_OF_STOCK.includes(s.id),
  }));

export async function getOutOfStock(): Promise<Set<string>> {
  let rows = await db.select().from(schema.stock);
  if (rows.length === 0) {
    await db.insert(schema.stock).values(defaults()).onConflictDoNothing();
    rows = await db.select().from(schema.stock);
  }
  return new Set(rows.filter((r) => !r.inStock).map((r) => r.skuId));
}

export async function setInStock(skuId: string, inStock: boolean) {
  await getOutOfStock();
  await db
    .update(schema.stock)
    .set({ inStock })
    .where(eq(schema.stock.skuId, skuId));
}

export async function resetStock() {
  await db.delete(schema.stock);
  await db.insert(schema.stock).values(defaults());
}
