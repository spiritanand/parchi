import { z } from "zod";

export const ACTIONS = [
  "add_items",
  "set_qty",
  "ask_item",
  "checkout",
  "confirm",
  "cancel",
  "none",
] as const;
export type Action = (typeof ACTIONS)[number];

export const turnSchema = z.object({
  action: z.enum(ACTIONS),
  lang: z.enum(["hinglish", "hindi", "english"]),
  lines: z.array(
    z.object({
      said: z.string(),
      skuIds: z.array(z.string()),
      qty: z.number().nullable(),
    }),
  ),
});

export type ParsedTurn = z.infer<typeof turnSchema>;
