import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TurnResult } from "@/lib/agent/engine";

const next = vi.hoisted(() => ({ result: null as TurnResult | null }));
vi.mock("@/lib/agent/engine", () => ({
  runTurn: async () => next.result,
}));
vi.mock("@/lib/agent/model", () => ({ parseTurn: async () => null }));

const { POST } = await import("./route");

const post = (body: unknown) =>
  POST(
    new Request("http://test/api/v1/message", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );

const turn = (reply: TurnResult["turn"]["reply"]): TurnResult["turn"] => ({
  id: 1,
  input: { type: "text", text: "x" },
  reply,
  steps: [],
  createdAt: 0,
});

describe("POST /api/v1/message", () => {
  beforeEach(() => {
    next.result = null;
  });

  it("returns 503 model_unavailable when the model call failed", async () => {
    next.result = {
      turn: turn([{ type: "text", text: "Yeh samajh nahi aaya" }]),
      conflict: false,
      failed: "model",
    };
    const res = await post({ phone: "9876543210", message: "2 kilo aata" });
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("model_unavailable");
  });

  it("returns 503 server_error when the database failed", async () => {
    next.result = {
      turn: turn([{ type: "text", text: "dikkat" }]),
      conflict: false,
      failed: "db",
    };
    const res = await post({ phone: "9876543210", message: "2 kilo aata" });
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("server_error");
  });

  it("returns 200 with the reply on success", async () => {
    next.result = {
      turn: turn([{ type: "text", text: "Ho gaya." }]),
      conflict: false,
    };
    const res = await post({ phone: "9876543210", message: "2 kilo aata" });
    expect(res.status).toBe(200);
    expect((await res.json()).reply).toBe("Ho gaya.");
  });
});
