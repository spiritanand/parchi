"use client";

import type { Block, LineView, Tap } from "@/lib/agent/types";

type Send = (tap: Tap) => void;

const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

function SlipLines({ lines }: { lines: LineView[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {lines.map((line, i) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: lines of a rendered bill never reorder
          key={i}
          className="parchi-line"
        >
          <span className="min-w-0 break-words">{line.name}</span>
          <span className="parchi-leader" />
          <span className="shrink-0 text-muted tabular-nums">{line.qty}</span>
          <span className="w-16 shrink-0 text-right tabular-nums">
            {rupees(line.amount)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SlipTotal({ label, total }: { label: string; total: number }) {
  return (
    <p className="flex items-baseline justify-between gap-4 border-t border-ink pt-3">
      <span className="text-[15px] font-medium">{label}</span>
      <span className="font-mono text-xl font-medium tabular-nums">
        {rupees(total)}
      </span>
    </p>
  );
}

export function BlockView({
  block,
  active,
  onTap,
}: {
  block: Block;
  active: boolean;
  onTap: Send;
}) {
  switch (block.type) {
    case "text":
      return (
        <p className="max-w-[60ch] text-base leading-relaxed whitespace-pre-line">
          {block.text}
        </p>
      );

    case "options":
      return (
        <div className="flex flex-wrap gap-2">
          {block.options.map((option) => (
            <button
              key={`${option.skuId}-${option.qty}`}
              type="button"
              className="opt"
              disabled={!active}
              onClick={() =>
                onTap({ kind: "add", skuId: option.skuId, qty: option.qty })
              }
            >
              {option.label}
            </button>
          ))}
        </div>
      );

    case "cart":
      return (
        <div className="card flex w-full max-w-md flex-col gap-3">
          <p className="label">{block.title}</p>
          <ul className="flex flex-col gap-1.5">
            {block.lines.map((line, i) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: lines of a rendered cart never reorder
                key={i}
                className="flex items-baseline gap-3 text-[15px] leading-relaxed"
              >
                <span className="min-w-0 flex-1 break-words">{line.name}</span>
                <span className="shrink-0 font-mono text-sm text-muted tabular-nums">
                  {line.qty}
                </span>
                <span className="w-16 shrink-0 text-right font-mono text-sm tabular-nums">
                  {rupees(line.amount)}
                </span>
              </li>
            ))}
          </ul>
          <p className="flex items-baseline justify-between gap-4 border-t border-line pt-3 text-[15px] font-medium">
            <span>{block.totalLabel}</span>
            <span className="font-mono tabular-nums">
              {rupees(block.total)}
            </span>
          </p>
          <button
            type="button"
            className="btn-ghost w-fit"
            disabled={!active}
            onClick={() => onTap({ kind: "checkout" })}
          >
            {block.billLabel}
          </button>
        </div>
      );

    case "bill":
      return (
        <div className="parchi flex w-full max-w-md flex-col gap-4">
          <div>
            <p className="text-[17px] leading-snug font-medium">{block.shop}</p>
            <p className="text-meta text-muted">{block.title}</p>
          </div>
          <div className="parchi-rule" />
          <SlipLines lines={block.lines} />
          <SlipTotal label={block.totalLabel} total={block.total} />
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              className="btn"
              disabled={!active}
              onClick={() => onTap({ kind: "confirm", token: block.token })}
            >
              {block.confirmLabel}
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={!active}
              onClick={() => onTap({ kind: "change" })}
            >
              {block.changeLabel}
            </button>
          </div>
        </div>
      );

    case "placed":
      return (
        <div className="parchi flex w-full max-w-md flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[17px] leading-snug font-medium">
                {block.shop}
              </p>
              <p className="font-mono text-[28px] leading-tight font-medium tracking-[0.04em]">
                {block.orderId}
              </p>
            </div>
            <span className="chip-ok mt-0.5 shrink-0">
              <span className="dot" />
              {block.title}
            </span>
          </div>
          <div className="parchi-rule" />
          <SlipLines lines={block.lines} />
          <SlipTotal label={block.totalLabel} total={block.total} />
          <p className="text-sm leading-relaxed text-muted">{block.note}</p>
        </div>
      );
  }
}
