"use client";

import { SendHorizontal, SquarePen } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { Block, Tap, TurnInput, TurnRecord } from "@/lib/agent/types";
import { SKU_BY_ID } from "@/lib/catalog";
import { BlockView } from "./blocks";
import { Header } from "./nav";
import { StepsPanel } from "./steps";

type SessionData = {
  shop: { name: string; area: string };
  turns: TurnRecord[];
};

const STARTERS = [
  "2 kilo aata, ek Amul butter aur aadha kilo pyaaz",
  "ek doodh bhej do",
  "maggi hai kya?",
  "एक किलो चीनी और दो ब्रेड",
];

const TAP_LABEL = {
  checkout: "Make the bill",
  confirm: "Confirm order",
  change: "Change order",
} as const;

function tapLabel(tap: Tap, before: Block[]): string {
  for (const block of before) {
    if (tap.kind === "add" && block.type === "options") {
      const option = block.options.find((o) => o.skuId === tap.skuId);
      if (option) return option.label;
    }
    if (tap.kind === "checkout" && block.type === "cart") {
      return block.billLabel;
    }
    if (tap.kind === "confirm" && block.type === "bill") {
      return block.confirmLabel;
    }
    if (tap.kind === "change" && block.type === "bill") {
      return block.changeLabel;
    }
  }
  if (tap.kind === "add") return SKU_BY_ID.get(tap.skuId)?.name ?? "Add item";
  return TAP_LABEL[tap.kind];
}

const WIDE = "(min-width: 1024px)";

function watchWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// The side panel is drawn filled while it is open, so the state reads without the label.
function StepsIcon({ panelClass }: { panelClass: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M14 3v18" />
      <path
        d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5z"
        fill="currentColor"
        className={panelClass}
      />
    </svg>
  );
}

// A tap echoes the label the customer pressed, which lives in the reply before it.
function Bubble({ input, before }: { input: TurnInput; before?: TurnRecord }) {
  return (
    <p className="ml-auto max-w-[85%] rounded-lg border border-line bg-raise px-4 py-2.5 text-base leading-relaxed break-words">
      {input.type === "text"
        ? input.text
        : tapLabel(input.tap, before?.reply ?? [])}
    </p>
  );
}

export function Chat() {
  const [data, setData] = useState<SessionData | null>(null);
  const [turns, setTurns] = useState<TurnRecord[]>([]);
  const [sending, setSending] = useState<TurnInput | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState("");
  // Until hydration the width is unknown, so null leaves open or closed to CSS.
  const wide = useSyncExternalStore<boolean | null>(
    watchWide,
    () => window.matchMedia(WIDE).matches,
    () => null,
  );
  const [stepsChoice, setStepsChoice] = useState<boolean | null>(null);
  const stepsOpen = stepsChoice ?? wide;
  const endRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/session");
    if (!response.ok) throw new Error("session");
    const session: SessionData = await response.json();
    setData(session);
    setTurns(session.turns ?? []);
  }, []);

  useEffect(() => {
    load().catch(() => setFailed(true));
  }, [load]);

  const threadRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const thread = threadRef.current;
    if (!thread) return;
    const observer = new ResizeObserver(() =>
      endRef.current?.scrollIntoView({ block: "end" }),
    );
    observer.observe(thread);
    return () => observer.disconnect();
  }, []);

  const send = useCallback(
    async (input: TurnInput) => {
      if (busy.current) return;
      busy.current = true;
      setSending(input);
      setFailed(false);
      const fail = () => {
        setFailed(true);
        if (input.type === "text") setDraft((draft) => draft || input.text);
      };
      try {
        const response = await fetch("/api/turn", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(input),
        });
        if (response.status === 409) await load();
        else if (!response.ok) fail();
        else {
          const result: { turn: TurnRecord } = await response.json();
          setTurns((previous) => [...previous, result.turn]);
        }
      } catch {
        fail();
      } finally {
        busy.current = false;
        setSending(null);
      }
    },
    [load],
  );

  const newOrder = async () => {
    if (busy.current) return;
    busy.current = true;
    setFailed(false);
    try {
      await fetch("/api/session", { method: "POST" });
      setTurns([]);
      setDraft("");
      await load();
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
    }
  };

  const sendText = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setDraft("");
    send({ type: "text", text: trimmed });
  };
  const sendTap = (tap: Tap) => send({ type: "tap", tap });
  const toggleSteps = () =>
    setStepsChoice((choice) => !(choice ?? window.matchMedia(WIDE).matches));
  const shop = data?.shop;
  const whenOpen =
    stepsOpen === null ? "max-lg:hidden" : stepsOpen ? "" : "hidden";
  const whenClosed =
    stepsOpen === null ? "lg:hidden" : stepsOpen ? "hidden" : "";
  const stepsButtonLook =
    stepsOpen === null
      ? "lg:border-brand lg:bg-brand-wash lg:text-brand-hover lg:hover:border-brand lg:hover:bg-brand-wash"
      : stepsOpen
        ? "border-brand bg-brand-wash text-brand-hover hover:border-brand hover:bg-brand-wash"
        : "";
  const stepsLabel =
    stepsOpen === null
      ? "Agent steps"
      : stepsOpen
        ? "Hide steps"
        : "Show steps";

  return (
    <div className="flex h-dvh flex-col">
      <Header wide>
        <button
          type="button"
          className="btn-ghost btn-sm px-2 sm:px-3"
          aria-label="Start a new order"
          disabled={Boolean(sending) || turns.length === 0}
          onClick={newOrder}
        >
          <SquarePen size={14} strokeWidth={1.75} />
          <span className="hidden sm:inline">New order</span>
        </button>
        <button
          type="button"
          className={`btn-ghost btn-sm px-2 sm:min-w-[7.5rem] sm:px-3 ${stepsButtonLook}`}
          aria-label={stepsLabel}
          aria-expanded={stepsOpen ?? undefined}
          aria-controls="agent-steps"
          onClick={toggleSteps}
        >
          <StepsIcon panelClass={whenOpen} />
          <span className={`max-sm:hidden ${whenOpen}`}>Hide steps</span>
          <span className={`max-sm:hidden ${whenClosed}`}>Show steps</span>
        </button>
      </Header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div
              ref={threadRef}
              className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-8 sm:px-6"
            >
              <div className="flex flex-col gap-3">
                <p className="max-w-[60ch] text-base leading-relaxed">
                  {shop
                    ? `Namaste, main Parchi hoon, ${shop.name} ka order desk. Jo chahiye woh likh dijiye, jaise ghar ki parchi.`
                    : "Namaste, main Parchi hoon. Ek second, dukaan khol raha hoon."}
                </p>
                <p className="text-sm leading-relaxed text-muted">
                  Hinglish, हिंदी or English. Type it the way you would say it.
                </p>
                {turns.length === 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {STARTERS.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        disabled={!data || Boolean(sending)}
                        className="opt"
                        onClick={() => sendText(starter)}
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {turns.map((turn, index) => {
                const active = index === turns.length - 1 && !sending;
                return (
                  <div
                    key={turn.id || `t-${turn.createdAt}`}
                    className="flex flex-col gap-3"
                  >
                    <Bubble input={turn.input} before={turns[index - 1]} />
                    {turn.reply.map((block, i) => (
                      <BlockView
                        // biome-ignore lint/suspicious/noArrayIndexKey: reply blocks of a finished turn never reorder
                        key={i}
                        block={block}
                        active={active}
                        onTap={sendTap}
                      />
                    ))}
                  </div>
                );
              })}

              {sending && (
                <div className="flex flex-col gap-3">
                  <Bubble input={sending} before={turns.at(-1)} />
                  <p className="flex items-center gap-2.5 text-sm text-muted">
                    <span className="size-2 animate-pulse rounded-full bg-brand" />
                    Reading your parchi
                  </p>
                </div>
              )}
              {failed && (
                <p className="chip-bad h-auto w-fit py-1.5 text-sm whitespace-normal">
                  <span className="dot shrink-0" />
                  Couldn't reach the order desk. Nothing was changed. Try again.
                </p>
              )}
              <div ref={endRef} className="h-4" />
            </div>
          </div>

          <form
            className="shrink-0 border-t border-line"
            onSubmit={(event) => {
              event.preventDefault();
              sendText(draft);
            }}
          >
            <div className="mx-auto w-full max-w-2xl px-4 pt-3 pb-2.5 sm:px-6">
              <div className="flex gap-2">
                <input
                  className="input h-12 text-base"
                  value={draft}
                  maxLength={500}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="2 kilo aata, ek Amul butter…"
                  aria-label="Your order"
                  enterKeyHint="send"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="btn h-12 px-5"
                  disabled={!draft.trim() || Boolean(sending) || !data}
                  aria-label="Send"
                >
                  <SendHorizontal size={18} strokeWidth={1.75} />
                </button>
              </div>
              <p className="pt-2 text-meta text-muted">
                Runs on the web today. The same agent plugs into WhatsApp.
              </p>
            </div>
          </form>
        </section>

        <aside
          id="agent-steps"
          className={`${whenOpen} max-h-[42dvh] shrink-0 overflow-y-auto border-t border-line lg:max-h-none lg:w-[440px] lg:border-t-0 lg:border-l`}
        >
          <div className="sticky top-0 z-10 border-b border-line bg-paper px-4 py-3">
            <h2 className="text-[15px] font-medium">Agent steps</h2>
            <p className="text-meta text-muted">
              The model proposes one action. Code does the rest.
            </p>
          </div>
          <StepsPanel turns={turns} />
        </aside>
      </div>
    </div>
  );
}
