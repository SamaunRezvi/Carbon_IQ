"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action-state";

const IDLE: ActionState = { ok: null, message: "" };

/** A form bound to a server action. Shows the outcome next to the button, for screen readers too. */
export function ActionForm({
  action,
  submit,
  children,
  variant = "default",
  disabled = false,
  working = "Working",
  wide = false,
}: {
  readonly action: (state: ActionState, data: FormData) => Promise<ActionState>;
  readonly submit: string;
  readonly children?: ReactNode;
  readonly variant?: "default" | "outline" | "destructive";
  readonly disabled?: boolean;
  /** What the button says while the form is being sent. */
  readonly working?: string;
  /** A full-width button with the outcome centred under it, for sign-in style forms. */
  readonly wide?: boolean;
}) {
  const [state, run, pending] = useActionState(action, IDLE);
  return (
    <form action={run} className="space-y-3">
      {children}
      <div
        className={wide ? "flex flex-col items-stretch gap-3" : "flex flex-wrap items-center gap-3"}
      >
        <Button
          type="submit"
          variant={variant}
          disabled={pending || disabled}
          className={wide ? "h-11 w-full justify-center text-base" : undefined}
        >
          {pending ? working : submit}
        </Button>
        <p
          role="status"
          aria-live="polite"
          className={`text-sm ${wide ? "text-center" : ""} ${state.ok === false ? "text-destructive" : "text-emerald-700"}`}
        >
          {state.message}
        </p>
      </div>
    </form>
  );
}
