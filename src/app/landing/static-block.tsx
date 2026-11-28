"use client";

import { BlockView } from "@/components/blocks";
import type { Block } from "@/lib/agent/types";

const noop = () => {};

export function StaticBlock({ block }: { block: Block }) {
  return <BlockView block={block} active onTap={noop} />;
}
