import { listTurns } from "@/lib/agent/session";
import { SHOP } from "@/lib/catalog";
import { ensureSessionId, startNewSession } from "@/lib/session-cookie";

export async function GET() {
  const sessionId = await ensureSessionId();
  return Response.json({ shop: SHOP, turns: await listTurns(sessionId) });
}

// A new chat is a new session cookie; earlier orders stay on the shop board.
export async function POST() {
  await startNewSession();
  return Response.json({ ok: true });
}
