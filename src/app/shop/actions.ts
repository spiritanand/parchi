"use server";

import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { SKU_BY_ID } from "@/lib/catalog";
import { setOrderStatus } from "@/lib/orders";
import { resetStock, setInStock } from "@/lib/stock";

export async function resetDemoData() {
  await db.delete(schema.turns);
  await db.delete(schema.sessions);
  await db.delete(schema.orders);
  await resetStock();
  revalidatePath("/shop");
}

export async function markPacked(orderId: string) {
  if (typeof orderId !== "string" || orderId.length > 40) return;
  await setOrderStatus(orderId, "packed");
  revalidatePath("/shop");
}

export async function setStock(skuId: string, inStock: boolean) {
  if (typeof skuId !== "string" || !SKU_BY_ID.has(skuId)) return;
  await setInStock(skuId, inStock === true);
  revalidatePath("/shop");
}
