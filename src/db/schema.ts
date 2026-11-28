import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export type OrderLine = {
  skuId: string;
  name: string;
  qty: number;
  unit: "kg" | "pc";
  price: number;
  amount: number;
};

export const stock = sqliteTable("stock", {
  skuId: text("sku_id").primaryKey(),
  inStock: integer("in_stock", { mode: "boolean" }).notNull(),
});

export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id").notNull(),
    billKey: text("bill_key").notNull(),
    phone: text("phone"),
    lines: text("lines", { mode: "json" }).$type<OrderLine[]>().notNull(),
    total: integer("total").notNull(),
    lang: text("lang").notNull(),
    status: text("status", { enum: ["new", "packed"] }).notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("orders_bill_key_idx").on(t.billKey),
    index("orders_created_idx").on(t.createdAt),
  ],
);

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  state: text("state", { mode: "json" }).notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const turns = sqliteTable(
  "turns",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionId: text("session_id").notNull(),
    input: text("input", { mode: "json" }).notNull(),
    reply: text("reply", { mode: "json" }).notNull(),
    steps: text("steps", { mode: "json" }).notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("turns_session_idx").on(t.sessionId, t.id)],
);
