import { CATALOG, SHOP } from "@/lib/catalog";
import { getOutOfStock } from "@/lib/stock";

export const dynamic = "force-dynamic";

export async function GET() {
  const out = await getOutOfStock();
  return Response.json({
    shop: SHOP,
    currency: "INR",
    items: CATALOG.map((s) => ({
      sku: s.id,
      name: s.name,
      name_hi: s.hi,
      sold: s.unit === "kg" ? "per kg" : "per piece",
      price: s.price,
      in_stock: !out.has(s.id),
    })),
  });
}
