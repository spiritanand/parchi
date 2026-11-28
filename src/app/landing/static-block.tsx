"use client";

import { BlockView } from "@/components/blocks";
import type { Block } from "@/lib/agent/types";

const noop = () => {};

export function StaticBlock({
  block,
  active = true,
}: {
  block: Block;
  active?: boolean;
}) {
  return <BlockView block={block} active={active} onTap={noop} />;
}
