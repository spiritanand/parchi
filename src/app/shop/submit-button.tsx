"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function SubmitButton({
  className,
  label,
  children,
}: {
  className: string;
  label?: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={`${className} ${pending ? "opacity-50" : ""}`}
      disabled={pending}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}
