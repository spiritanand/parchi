"use client";

import { Pause, Play, SendHorizontal } from "lucide-react";
import {
  motion,
  useAnimate,
  useInView,
  useMotionValue,
  usePageInView,
  useReducedMotion,
  type Variants,
} from "motion/react";
import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { spring, useAnimateIn } from "@/components/motion";
import type { Block } from "@/lib/agent/types";
import { StaticBlock } from "./static-block";

export type Story = {
  shop: { name: string; area: string };
  orderSaid: string;
  maggiSaid: string;
  added: Block;
  maggiOut: Block;
  substitutes: Block;
  bill: Block;
  placed: Block;
  ticket: {
    id: string;
    meta: string;
    lines: Array<{ name: string; qty: string; amount: string }>;
    total: string;
  };
};

const EMPTY = 0;
const TYPE_1 = 1;
const SEND_1 = 2;
const READ_1 = 3;
const REPLY_1 = 4;
const TYPE_2 = 5;
const SEND_2 = 6;
const READ_2 = 7;
const REPLY_2 = 8;
const PICK = 9;
const BILL = 10;
const CONFIRM = 11;
const PLACED = 12;
const RESET = 13;

type Frame = { beat: number; draft: string; ms: number };

function typing(beat: number, text: string, step: number, ms: number) {
  const frames: Frame[] = [];
  for (let end = step; end < text.length + step; end += step) {
    frames.push({ beat, draft: text.slice(0, end), ms });
  }
  return frames;
}

function script(story: Story): Frame[] {
  return [
    { beat: EMPTY, draft: "", ms: 500 },
    ...typing(TYPE_1, story.orderSaid, 2, 40),
    { beat: SEND_1, draft: story.orderSaid, ms: 280 },
    { beat: READ_1, draft: "", ms: 900 },
    { beat: REPLY_1, draft: "", ms: 1700 },
    ...typing(TYPE_2, story.maggiSaid, 1, 45),
    { beat: SEND_2, draft: story.maggiSaid, ms: 280 },
    { beat: READ_2, draft: "", ms: 800 },
    { beat: REPLY_2, draft: "", ms: 1700 },
    { beat: PICK, draft: "", ms: 600 },
    { beat: BILL, draft: "", ms: 1900 },
    { beat: CONFIRM, draft: "", ms: 600 },
    { beat: PLACED, draft: "", ms: 3000 },
    { beat: RESET, draft: "", ms: 350 },
  ];
}

const FIRST_HOLD = 900;
const CHAPTERS = [
  { from: EMPTY, to: REPLY_1, name: "the customer sends an order" },
  { from: TYPE_2, to: PICK, name: "an item is out of stock" },
  { from: BILL, to: CONFIRM, name: "the bill is ready" },
  { from: PLACED, to: PLACED, name: "the shop gets the order" },
];

// After a jump, content from before the chosen step mounts already in place; only that step animates in.
const Since = createContext(EMPTY);

function useArrival(at: number) {
  const since = useContext(Since);
  return useAnimateIn() && at >= since;
}

const PRESS: Record<number, string> = {
  [SEND_1]: "[data-send]",
  [SEND_2]: "[data-send]",
  [PICK]: "[data-options] .opt:first-child",
  [CONFIRM]: "[data-bill] .btn",
};

// Every tilt is clockwise about the top edge, so the slip never swings past the stage's right padding on a phone.
const slip: Variants = {
  off: {
    opacity: 0,
    y: -28,
    rotate: 4,
    scale: 0.97,
    transition: { duration: 0.2, ease: "easeOut" },
  },
  faded: { opacity: 0, transition: { duration: 0.2 } },
  on: { opacity: 1, y: 0, rotate: 1.5, scale: 1, transition: spring.settle },
};

const board: Variants = {
  off: { opacity: 0, transition: { duration: 0.2 } },
  faded: { opacity: 0, transition: { duration: 0.2 } },
  on: { opacity: 1, transition: { duration: 0.3 } },
};

const chip: Variants = {
  off: { opacity: 0, scale: 0.86, transition: { duration: 0.2 } },
  faded: { opacity: 0, transition: { duration: 0.2 } },
  on: {
    opacity: 1,
    scale: 1,
    transition: { ...spring.settle, delay: 0.28 },
  },
};

function Arrive({
  at,
  children,
  y = 8,
  className,
  ...data
}: {
  at: number;
  children: ReactNode;
  y?: number;
  className?: string;
  "data-options"?: boolean;
  "data-bill"?: boolean;
}) {
  const animateIn = useArrival(at);
  return (
    <motion.div
      initial={animateIn ? { opacity: 0, y } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={spring.soft}
      className={className}
      {...data}
    >
      {children}
    </motion.div>
  );
}

// Same classes as Bubble in src/components/chat.tsx.
function Bubble({ at, children }: { at: number; children: string }) {
  const animateIn = useArrival(at);
  return (
    <motion.p
      initial={animateIn ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={spring.soft}
      className="ml-auto max-w-[85%] rounded-lg border border-line bg-raise px-4 py-2.5 text-base leading-relaxed break-words"
    >
      {children}
    </motion.p>
  );
}

// Same wording and classes as the pending row in src/components/chat.tsx.
function Reading({ running }: { running: boolean }) {
  return (
    <p className="flex items-center gap-2.5 text-sm text-muted">
      <span
        className="size-2 animate-pulse rounded-full bg-brand motion-reduce:animate-none"
        style={{ animationPlayState: running ? "running" : "paused" }}
      />
      Reading your parchi
    </p>
  );
}

// Same markup as an order on src/app/shop/page.tsx.
function Ticket({ ticket }: { ticket: Story["ticket"] }) {
  return (
    <div className="parchi flex flex-col gap-3 px-3.5 pt-4 text-ink">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-2xl leading-tight font-medium tracking-[0.04em]">
            {ticket.id}
          </p>
          <p className="pt-0.5 text-xs text-muted tabular-nums">
            {ticket.meta}
          </p>
        </div>
        <motion.span variants={chip} className="chip-warn mt-1 shrink-0">
          <span className="dot" />
          New
        </motion.span>
      </div>
      <div className="parchi-rule" />
      <ul className="flex flex-col gap-1">
        {ticket.lines.map((line) => (
          <li key={line.name} className="parchi-line gap-1.5 text-xs">
            <span className="min-w-0 break-words">{line.name}</span>
            <span className="parchi-leader min-w-2" />
            <span className="shrink-0 text-muted tabular-nums">{line.qty}</span>
            <span className="w-9 shrink-0 text-right tabular-nums">
              {line.amount}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-4 border-t border-ink pt-2.5">
        <span className="text-[15px] font-medium">Total</span>
        <span className="font-mono text-lg font-medium tabular-nums">
          {ticket.total}
        </span>
      </p>
      <div className="btn-ghost h-9 w-full">Mark packed</div>
    </div>
  );
}

export function PreviewStage({
  story,
  summary,
}: {
  story: Story;
  summary: string;
}) {
  const frames = useMemo(() => script(story), [story]);
  const finished = frames.findIndex((frame) => frame.beat === PLACED);
  const [index, setIndex] = useState(finished);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [jump, setJump] = useState({ count: 0, since: EMPTY });
  const fresh = useRef(true);

  const hydrated = useAnimateIn();
  const reduce = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(root, { amount: 0.25 });
  const pageVisible = usePageInView();

  const wanted = choice ?? !(hydrated && reduce);
  const playing = hydrated && wanted && inView && pageVisible;
  const { beat, draft, ms } = frames[index];

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(
      () => {
        fresh.current = false;
        setJump((last) => (last.since ? { ...last, since: EMPTY } : last));
        setIndex((index + 1) % frames.length);
      },
      fresh.current ? FIRST_HOLD : ms,
    );
    return () => clearTimeout(timer);
  }, [playing, index, ms, frames.length]);

  const [card, animate] = useAnimate<HTMLDivElement>();
  const thread = useRef<HTMLDivElement>(null);
  const threadTop = useRef<number | null>(null);
  const seenJump = useRef(0);
  const y = useMotionValue(0);

  // The thread is bottom-anchored in CSS once it overflows; this turns each jump into a spring scroll.
  useLayoutEffect(() => {
    const node = thread.current;
    if (!node) return;
    const top = node.offsetTop;
    const from = threadTop.current;
    threadTop.current = top;
    const jumped = seenJump.current !== jump.count;
    seenJump.current = jump.count;
    if (jumped) {
      y.stop();
      y.jump(0);
      return;
    }
    if (from === null || from === top) return;
    if (reduce || beat === EMPTY) {
      y.stop();
      y.jump(0);
      return;
    }
    y.jump(y.get() + from - top);
    animate(y, 0, spring.soft);
  }, [beat, jump.count, reduce, y, animate]);

  useEffect(() => {
    const target = PRESS[beat];
    if (!target || reduce) return;
    let live = true;
    animate(target, { scale: 0.94 }, { ...spring.snappy, visualDuration: 0.1 })
      .then(() => live && animate(target, { scale: 1 }, spring.snappy))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [beat, reduce, animate]);

  const landed = beat === PLACED;
  const chapter = CHAPTERS.filter((each) => beat >= each.from).length - 1;
  const typingNow = beat === TYPE_1 || beat === TYPE_2;

  // Playing: start the step from its first frame. Paused: show the step finished.
  function go(to: number) {
    const target = wanted ? CHAPTERS[to].from : CHAPTERS[to].to;
    fresh.current = false;
    setJump({ count: jump.count + 1, since: CHAPTERS[to].from });
    setIndex(frames.findIndex((frame) => frame.beat === target));
  }

  function onArrows(event: KeyboardEvent<HTMLDivElement>) {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const dashes = [...event.currentTarget.querySelectorAll("button")];
    const next =
      dashes[dashes.indexOf(event.target as HTMLButtonElement) + step];
    if (!next) return;
    event.preventDefault();
    next.focus();
  }

  return (
    <div
      ref={root}
      className="relative w-full max-w-[400px] sm:max-w-[520px] lg:max-w-none"
    >
      <p className="sr-only">{summary}</p>

      {/* The minmax(0, 1fr) track keeps the draft being typed from widening the stage. */}
      <div
        aria-hidden
        inert
        className="pointer-events-none grid grid-cols-[minmax(0,1fr)] select-none"
      >
        <div className="w-full max-w-[400px] min-w-0 justify-self-center">
          <p className="stage-label flex min-h-8 items-center pb-1.5">
            Order chat
          </p>
          <div className="[zoom:0.875] lg:[zoom:0.8]">
            <div
              ref={card}
              className="flex h-[580px] flex-col overflow-hidden rounded-lg bg-paper text-ink lg:h-[685px]"
            >
              <div className="flex shrink-0 items-baseline justify-between gap-3 border-b border-line px-4 py-3">
                <span className="text-[15px] font-medium">
                  {story.shop.name}
                </span>
                <span className="text-meta text-muted">{story.shop.area}</span>
              </div>

              <div className="relative flex min-h-0 flex-1 flex-col justify-end overflow-hidden">
                <Since value={jump.since}>
                  <motion.div
                    key={jump.count}
                    ref={thread}
                    style={{ y }}
                    initial={false}
                    animate={{ opacity: beat === RESET ? 0 : 1 }}
                    transition={{ duration: beat === RESET ? 0.25 : 0 }}
                    className="mb-auto flex shrink-0 flex-col gap-6 px-4 py-5"
                  >
                    {beat >= READ_1 && (
                      <div className="flex flex-col gap-3">
                        <Bubble at={READ_1}>{story.orderSaid}</Bubble>
                        {beat === READ_1 && <Reading running={playing} />}
                        {beat >= REPLY_1 && (
                          <Arrive at={REPLY_1}>
                            <StaticBlock block={story.added} />
                          </Arrive>
                        )}
                      </div>
                    )}
                    {beat >= READ_2 && (
                      <div className="flex flex-col gap-3">
                        <Bubble at={READ_2}>{story.maggiSaid}</Bubble>
                        {beat === READ_2 && <Reading running={playing} />}
                        {beat >= REPLY_2 && (
                          <>
                            <Arrive at={REPLY_2}>
                              <StaticBlock block={story.maggiOut} />
                            </Arrive>
                            <Arrive
                              at={REPLY_2}
                              data-options
                              className={
                                beat >= PICK
                                  ? "[&_.opt:first-child]:border-brand [&_.opt:first-child]:bg-brand-wash [&_.opt:first-child]:text-brand-hover [&_.opt:last-child]:opacity-40"
                                  : undefined
                              }
                            >
                              <StaticBlock block={story.substitutes} />
                            </Arrive>
                          </>
                        )}
                      </div>
                    )}
                    {beat >= BILL && (
                      <Arrive at={BILL} data-bill y={14}>
                        <StaticBlock
                          block={story.bill}
                          active={beat < PLACED}
                        />
                      </Arrive>
                    )}
                    {beat >= PLACED && (
                      <Arrive at={PLACED}>
                        <StaticBlock block={story.placed} />
                      </Arrive>
                    )}
                  </motion.div>
                </Since>
              </div>

              <div className="shrink-0 border-t border-line px-4 pt-3 pb-3">
                <div className="flex gap-2">
                  <div
                    className={`input flex h-12 min-w-0 items-center overflow-hidden text-base whitespace-nowrap ${
                      draft ? "justify-end text-ink" : "text-muted"
                    }`}
                  >
                    {draft ? (
                      <span className="mr-auto flex items-center">
                        <span className="whitespace-pre">{draft}</span>
                        {typingNow && (
                          <span className="ml-px h-5 w-px shrink-0 bg-brand" />
                        )}
                      </span>
                    ) : (
                      "2 kilo aata, ek Amul butter…"
                    )}
                  </div>
                  <div
                    data-send
                    className={`btn h-12 px-5 ${draft ? "" : "opacity-40"}`}
                  >
                    <SendHorizontal size={18} strokeWidth={1.75} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <motion.div
          initial={false}
          animate={landed ? "on" : reduce ? "faded" : "off"}
          className="absolute top-0 -right-2.5 w-[244px] sm:right-0"
        >
          <motion.p
            variants={board}
            className="stage-label flex min-h-8 items-center pb-1.5"
          >
            Shop board
          </motion.p>
          <motion.div variants={slip} className="-mt-1.5 origin-top">
            <Ticket ticket={story.ticket} />
          </motion.div>
        </motion.div>
      </div>

      <div
        className={`mx-auto mt-2 flex max-w-[400px] items-center gap-2 ${hydrated ? "" : "invisible"}`}
      >
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would bring a legend and default chrome for four buttons */}
        <div
          role="group"
          aria-label="Steps of the example order"
          onKeyDown={onArrows}
          className="-ml-[3px] flex flex-1"
        >
          {CHAPTERS.map((each, i) => (
            <button
              key={each.name}
              type="button"
              onClick={() => go(i)}
              aria-label={`Step ${i + 1} of ${CHAPTERS.length}: ${each.name}`}
              aria-current={i === chapter ? "step" : undefined}
              className="group flex h-9 flex-1 items-center rounded-sm px-[3px] focus-visible:outline-cyan-400!"
            >
              <span
                className={`w-full rounded-full transition-[background-color,height] duration-200 ${
                  i === chapter
                    ? "h-1 bg-white"
                    : `h-0.5 group-hover:h-1 group-hover:bg-slate-100 ${i < chapter ? "bg-slate-300" : "bg-slate-500"}`
                }`}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setChoice(!wanted)}
          aria-label={
            wanted ? "Pause the example order" : "Play the example order"
          }
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-slate-700 text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 hover:text-slate-50 focus-visible:outline-cyan-400! active:translate-y-px"
        >
          {wanted ? (
            <Pause
              size={15}
              strokeWidth={1.5}
              fill="currentColor"
              aria-hidden
            />
          ) : (
            <Play size={15} strokeWidth={1.5} fill="currentColor" aria-hidden />
          )}
        </button>
      </div>
    </div>
  );
}
