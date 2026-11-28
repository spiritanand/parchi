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

const READING = "Reading your parchi";
const UNREACHABLE =
  "Couldn't reach the order desk. Nothing was changed. Try again.";
const CHANGED_ELSEWHERE =
  "Your order changed in another tab. Check it and send again.";
const NOT_OPENED =
  "Could not open the order desk. Check your connection and try again.";
const CLEAR_HINT = "Press again to clear this order";

function spoken(reply: Block[]): string {
  return reply
    .map((block) => {
      if (block.type === "text") return block.text;
      if (block.type === "options")
        return block.options.map((option) => option.label).join(", ");
      const lines = block.lines.map((line) => `${line.name} ${line.qty}`);
      return `${block.title}: ${lines.join(", ")}. ${block.totalLabel} ₹${block.total}.`;
    })
    .join(" ");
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
      <span className="sr-only">You: </span>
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
  const [trouble, setTrouble] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [armed, setArmed] = useState(false);
  // Read out by the live region; the thread itself is not live, so a restored session is not read end to end.
  const [said, setSaid] = useState("");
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

  const loadNotOpened = useCallback(() => {
    setLoadFailed(true);
    setSaid(NOT_OPENED);
  }, []);

  useEffect(() => {
    load().catch(loadNotOpened);
  }, [load, loadNotOpened]);

  const retryLoad = () => {
    setLoadFailed(false);
    setSaid("Opening the order desk");
    load()
      .then(() => setSaid(""))
      .catch(loadNotOpened);
  };

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(timer);
  }, [armed]);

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
      setTrouble(null);
      setSaid(READING);
      const fail = (why: string) => {
        setTrouble(why);
        setSaid(why);
        if (input.type === "text") setDraft((draft) => draft || input.text);
      };
      try {
        const response = await fetch("/api/turn", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(input),
        });
        if (response.status === 409) {
          await load();
          fail(CHANGED_ELSEWHERE);
        } else if (!response.ok) fail(UNREACHABLE);
        else {
          const result: { turn: TurnRecord } = await response.json();
          setTurns((previous) => [...previous, result.turn]);
          setSaid(spoken(result.turn.reply));
        }
      } catch {
        fail(UNREACHABLE);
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
    setTrouble(null);
    try {
      await fetch("/api/session", { method: "POST" });
      setTurns([]);
      setDraft("");
      await load();
      setSaid("New order started");
    } catch {
      setTrouble(UNREACHABLE);
      setSaid(UNREACHABLE);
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
  const latestCart = turns
    .flatMap((turn) => turn.reply)
    .findLast((block) => block.type !== "text" && block.type !== "options");
  const openOrder = Boolean(latestCart && latestCart.type !== "placed");
  const pressNewOrder = () => {
    if (openOrder && !armed) {
      setArmed(true);
      setSaid(CLEAR_HINT);
      return;
    }
    setArmed(false);
    newOrder();
  };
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
        <div className="relative">
          <button
            type="button"
            className={`btn-ghost btn-sm px-2 sm:min-w-[7.25rem] sm:px-3 ${
              armed
                ? "border-rose-300 bg-rose-50 text-rose-800 hover:border-rose-300 hover:bg-rose-100"
                : ""
            }`}
            aria-label={armed ? CLEAR_HINT : "Start a new order"}
            disabled={Boolean(sending) || turns.length === 0}
            onBlur={() => setArmed(false)}
            onClick={pressNewOrder}
          >
            <SquarePen size={14} strokeWidth={1.75} />
            <span className="hidden sm:inline">
              {armed ? "Clear order" : "New order"}
            </span>
          </button>
          {armed && (
            <p className="chip-bad pointer-events-none absolute top-full right-0 z-20 mt-2 border border-rose-200">
              {CLEAR_HINT}
            </p>
          )}
        </div>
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
              <div className="flex flex-col items-start gap-3">
                {loadFailed && !shop ? (
                  <>
                    <p className="chip-bad h-auto w-fit py-1.5 text-sm whitespace-normal">
                      <span className="dot shrink-0" />
                      {NOT_OPENED}
                    </p>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={retryLoad}
                    >
                      Try again
                    </button>
                  </>
                ) : (
                  <>
                    <p className="max-w-[60ch] text-base leading-relaxed">
                      {shop
                        ? `Namaste, main Parchi hoon, ${shop.name} ka order desk. Jo chahiye woh likh dijiye, jaise ghar ki parchi.`
                        : "Namaste, main Parchi hoon. Ek second, dukaan khol raha hoon."}
                    </p>
                    <p className="text-sm leading-relaxed text-muted">
                      Hinglish, हिंदी or English. Type it the way you would say
                      it.
                    </p>
                  </>
                )}
                {turns.length === 0 && !(loadFailed && !shop) && (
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
                    <span className="sr-only">Parchi: </span>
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
                    {READING}
                  </p>
                </div>
              )}
              {trouble && (
                <p
                  className={`${
                    trouble === CHANGED_ELSEWHERE ? "chip-warn" : "chip-bad"
                  } h-auto w-fit py-1.5 text-sm whitespace-normal`}
                >
                  <span className="dot shrink-0" />
                  {trouble}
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
                Runs on the web today. WhatsApp comes next.
              </p>
            </div>
          </form>
        </section>

        <p className="sr-only" aria-live="polite">
          {said}
        </p>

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
