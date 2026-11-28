"use client";

import { RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { resetDemoData } from "./actions";

export function ResetButton() {
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className={`btn-ghost btn-sm ${
        armed
          ? "border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
          : ""
      }`}
      disabled={pending}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (!armed) return setArmed(true);
        start(async () => {
          await resetDemoData();
          setArmed(false);
        });
      }}
    >
      <RotateCcw size={14} strokeWidth={1.75} />
      {pending
        ? "Resetting"
        : armed
          ? "Click again to clear orders and restock"
          : "Reset demo data"}
    </button>
  );
}
