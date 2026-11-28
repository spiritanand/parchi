"use client";

import { Check, Copy } from "lucide-react";
import { motion, type Variants } from "motion/react";
import {
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { spring } from "@/components/motion";

type Json = string | number | null | Json[] | { [key: string]: Json };

const PATH = "/api/v1/message";
const PHONE = "9876543210";
const LINES: Json = [
  { name: "Atta (loose)", qty: "2 kg", amount: 90 },
  { name: "Amul Butter 100 g", qty: "× 1", amount: 60 },
];

const STEPS: Array<{
  short: string;
  long: string;
  body: Json;
  response: Json;
  hint: string;
}> = [
  {
    short: "Send order",
    long: "Send the order",
    body: { phone: PHONE, message: "2 kilo aata aur ek Amul butter" },
    response: {
      reply:
        "Ho gaya. Atta (loose) 2 kg aur Amul Butter 100 g × 1 cart mein daal diya.",
      options: [],
      cart: { lines: LINES, total: 150 },
      bill: null,
      order: null,
      next: "Send more items, or send a message asking for the bill.",
    },
    hint: "Plain words in Hinglish, Hindi or English, up to 500 characters.",
  },
  {
    short: "Ask for bill",
    long: "Ask for the bill",
    body: { phone: PHONE, message: "bill bana do" },
    response: {
      reply: "Yeh raha aapka bill. Order laga dein?",
      options: [],
      cart: null,
      bill: { lines: LINES, total: 150, confirm_token: 2 },
      order: null,
      next: "To place this order, POST again with the same phone and the confirm_token as `confirm`.",
    },
    hint: "Same phone number, so it is the same cart.",
  },
  {
    short: "Confirm",
    long: "Confirm",
    body: { phone: PHONE, confirm: 2 },
    response: {
      reply: "Order lag gaya. Dukaan ko aapki parchi mil gayi.",
      options: [],
      cart: null,
      bill: null,
      order: { id: "R6Y9Q", lines: LINES, total: 150 },
      next: "Order placed. The shop has it.",
    },
    hint: "Send the confirm_token from your own bill as confirm.",
  },
];

const ERRORS = [
  { status: 400, code: "invalid_input" },
  { status: 400, code: "invalid_phone" },
  { status: 409, code: "busy_retry" },
];

const SERVER_ORIGIN = "http://localhost:3000";
const subscribe = () => () => {};
const clientOrigin = () => window.location.origin;
const serverOrigin = () => SERVER_ORIGIN;

const curl = (origin: string, body: Json) =>
  `curl -X POST ${origin}${PATH} \\\n  -H "content-type: application/json" \\\n  -d '${JSON.stringify(body)}'`;

function Punc({ children }: { children: string }) {
  return <span className="tok-punc">{children}</span>;
}

const isLeaf = (value: Json) => value === null || typeof value !== "object";

function JsonValue({ value, depth }: { value: Json; depth: number }) {
  if (value === null) return <span className="tok-num">null</span>;
  if (typeof value === "number")
    return <span className="tok-num">{value}</span>;
  if (typeof value === "string")
    return <span className="tok-str">{JSON.stringify(value)}</span>;

  const pad = "  ".repeat(depth + 1);
  const close = "  ".repeat(depth);

  if (Array.isArray(value)) {
    if (value.length === 0) return <Punc>[]</Punc>;
    return (
      <>
        <Punc>[</Punc>
        {"\n"}
        {value.map((item, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed sample response never reorders
          <Fragment key={index}>
            {pad}
            <JsonValue value={item} depth={depth + 1} />
            {index < value.length - 1 && <Punc>,</Punc>}
            {"\n"}
          </Fragment>
        ))}
        {close}
        <Punc>]</Punc>
      </>
    );
  }

  const entries = Object.entries(value);
  const inline = depth > 0 && entries.every(([, v]) => isLeaf(v));
  return (
    <>
      <Punc>{inline ? "{ " : "{"}</Punc>
      {!inline && "\n"}
      {entries.map(([key, v], index) => (
        <Fragment key={key}>
          {!inline && pad}
          <span className="tok-key">"{key}"</span>
          <Punc>: </Punc>
          <JsonValue value={v} depth={depth + 1} />
          {index < entries.length - 1 && <Punc>{inline ? ", " : ","}</Punc>}
          {!inline && "\n"}
        </Fragment>
      ))}
      {!inline && close}
      <Punc>{inline ? " }" : "}"}</Punc>
    </>
  );
}

function Command({ origin, body }: { origin: string; body: Json }) {
  return (
    <>
      <span className="text-slate-50">curl</span>{" "}
      <span className="tok-key">-X</span>{" "}
      <span className="text-slate-50">POST</span>{" "}
      <span className="tok-str">
        {origin}
        {PATH}
      </span>{" "}
      <Punc>{"\\"}</Punc>
      {"\n  "}
      <span className="tok-key">-H</span>{" "}
      <span className="tok-str">"content-type: application/json"</span>{" "}
      <Punc>{"\\"}</Punc>
      {"\n  "}
      <span className="tok-key">-d</span>{" "}
      <span className="tok-str">'{JSON.stringify(body)}'</span>
    </>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // The async clipboard is blocked on plain http outside localhost.
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

const pane: Variants = {
  shown: {
    opacity: 1,
    visibility: "visible",
    transition: { ...spring.snappy, delay: 0.08 },
  },
  hidden: {
    opacity: 0,
    transition: { duration: 0.1 },
    transitionEnd: { visibility: "hidden" },
  },
};

function PaneLabel({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 px-4">
      {children}
    </div>
  );
}

export function ApiPanel() {
  const origin = useSyncExternalStore(subscribe, clientOrigin, serverOrigin);
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const id = useId();

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const select = (index: number) => {
    setActive(index);
    setCopied(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = STEPS.length - 1;
    const next =
      event.key === "ArrowRight"
        ? (active + 1) % STEPS.length
        : event.key === "ArrowLeft"
          ? (active + last) % STEPS.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    select(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="stage min-w-0 self-start overflow-hidden rounded-lg">
      <div className="stage-rule flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3">
        <span className="rounded-sm bg-cyan-950 px-1.5 py-0.5 font-mono text-xs font-medium text-cyan-300">
          POST
        </span>
        <span className="font-mono text-sm text-slate-50">{PATH}</span>
      </div>

      <div
        role="tablist"
        aria-label="Steps to place an order"
        className="stage-rule flex gap-1 border-b px-2 py-2"
      >
        {STEPS.map((step, index) => {
          const selected = index === active;
          return (
            <button
              key={step.long}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${index}`}
              aria-selected={selected}
              aria-controls={`${id}-panel-${index}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(index)}
              onKeyDown={onKeyDown}
              className={`flex h-9 items-center gap-2 rounded-md px-2.5 text-meta font-medium whitespace-nowrap transition-colors ${
                selected
                  ? "bg-slate-800 text-slate-50"
                  : "text-slate-400 hover:text-slate-100"
              }`}
            >
              <span
                className={`font-mono ${selected ? "text-cyan-300" : "text-slate-500"}`}
              >
                {index + 1}
              </span>
              <span className="sm:hidden">{step.short}</span>
              <span className="hidden sm:inline">{step.long}</span>
            </button>
          );
        })}
      </div>

      <div className="grid">
        {STEPS.map((step, index) => {
          const selected = index === active;
          return (
            <motion.div
              key={step.long}
              role="tabpanel"
              id={`${id}-panel-${index}`}
              aria-labelledby={`${id}-tab-${index}`}
              inert={!selected}
              initial={false}
              animate={selected ? "shown" : "hidden"}
              variants={pane}
              className="col-start-1 row-start-1 min-w-0"
            >
              <PaneLabel>
                <span className="stage-label">Request</span>
                <button
                  type="button"
                  onClick={async () => {
                    if (await copyText(curl(origin, step.body)))
                      setCopied(true);
                  }}
                  className="-mr-2 flex h-8 items-center gap-1.5 rounded-md px-2 text-meta font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-slate-50 active:translate-y-px"
                >
                  {copied && selected ? (
                    <Check
                      size={14}
                      strokeWidth={2}
                      aria-hidden
                      className="text-cyan-300"
                    />
                  ) : (
                    <Copy size={14} strokeWidth={1.75} aria-hidden />
                  )}
                  <span aria-live="polite">
                    {copied && selected ? "Copied" : "Copy curl"}
                  </span>
                </button>
              </PaneLabel>
              <pre className="overflow-x-auto px-4 pb-1 font-mono text-[13px] leading-relaxed">
                <code>
                  <Command origin={origin} body={step.body} />
                </code>
              </pre>
              <p className="px-4 pt-2 pb-4 text-meta text-slate-400">
                {step.hint}
              </p>

              <div className="stage-rule border-t">
                <PaneLabel>
                  <span className="stage-label">Response</span>
                  <span className="flex items-center gap-2 font-mono text-xs text-slate-400">
                    <span className="dot text-emerald-400" />
                    <span className="text-slate-100">200 OK</span>
                    <span>application/json</span>
                  </span>
                </PaneLabel>
                <pre className="overflow-x-auto px-4 pb-4 font-mono text-[13px] leading-relaxed">
                  <code>
                    <JsonValue value={step.response} depth={0} />
                  </code>
                </pre>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="stage-rule flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t px-4 py-3 font-mono text-xs text-slate-400">
        <span className="font-sans text-meta font-medium">Errors</span>
        {ERRORS.map((error) => (
          <span key={error.code} className="whitespace-nowrap">
            <span className="text-slate-100">{error.status}</span> {error.code}
          </span>
        ))}
      </div>
    </div>
  );
}
