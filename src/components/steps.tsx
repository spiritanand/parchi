"use client";

import type { Step, TurnInput, TurnRecord } from "@/lib/agent/types";

const kindLabel: Record<Step["kind"], string> = {
  input: "Input",
  model: "Model",
  guard: "Guard",
  tool: "Tool",
  state: "State",
};

const dotTone: Record<Step["status"], string> = {
  info: "text-line-strong",
  ok: "text-emerald-600",
  blocked: "text-rose-600",
  error: "text-rose-600",
};

const said = (input: TurnInput) =>
  input.type === "text" ? input.text : `Button: ${input.tap.kind}`;

function StepRow({ step }: { step: Step }) {
  const stopped = step.status === "blocked" || step.status === "error";
  const frame =
    step.kind === "model"
      ? "border-cyan-200 bg-brand-wash"
      : stopped
        ? "border-rose-200 bg-rose-50"
        : "border-transparent";
  return (
    <li
      className={`grid grid-cols-[4rem_1fr] gap-x-2 rounded-md border px-2 py-1.5 font-mono text-meta leading-relaxed ${frame}`}
    >
      <span
        className={`flex items-center gap-1.5 self-start font-medium ${
          step.kind === "model" ? "text-brand-hover" : "text-ink-2"
        }`}
      >
        <span className={`dot ${dotTone[step.status]}`} />
        {kindLabel[step.kind]}
      </span>
      <span className="min-w-0 break-words">
        <span className="flex flex-wrap items-center gap-x-2 text-ink">
          {step.label}
          {stopped && (
            <span className="chip-bad h-5 font-sans">
              {step.status === "blocked" ? "Blocked" : "Error"}
            </span>
          )}
        </span>
        <span className="block text-muted">{step.detail}</span>
      </span>
    </li>
  );
}

export function StepsPanel({ turns }: { turns: TurnRecord[] }) {
  if (turns.length === 0) {
    return (
      <p className="p-4 text-sm leading-relaxed text-muted">
        The model reads the message and proposes one action; code checks it,
        runs the tools and writes the reply. Send a message to watch each step.
      </p>
    );
  }
  return (
    <ol className="divide-y divide-line">
      {[...turns].reverse().map((turn, index) => (
        <li key={turn.id || `t-${turn.createdAt}`} className="px-2 py-4">
          <div className="mb-2 flex items-baseline justify-between gap-3 px-2">
            <p className="min-w-0 truncate text-sm">
              <span className="font-medium tabular-nums">
                Turn {turns.length - index}
              </span>
              <span className="ml-2 text-muted">{said(turn.input)}</span>
            </p>
            {index === 0 && <span className="chip-warn shrink-0">Latest</span>}
          </div>
          <ul className="flex flex-col gap-0.5">
            {turn.steps.map((step, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: steps are an append-only log for a finished turn
              <StepRow key={i} step={step} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
