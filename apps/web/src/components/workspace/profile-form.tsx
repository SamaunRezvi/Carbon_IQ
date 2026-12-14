"use client";

import { Camera } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { UserAvatar } from "@/components/site/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionState } from "@/lib/action-state";

const IDLE: ActionState = { ok: null, message: "" };

export interface ProfileWords {
  readonly photoTitle: string;
  readonly choose: string;
  readonly remove: string;
  readonly hint: string;
  readonly email: string;
  readonly role: string;
  readonly name: string;
  readonly save: string;
  readonly saving: string;
}

/** The picture can be previewed before it is saved. Email and role are shown but not editable. */
export function ProfileForm({
  action,
  words,
  name,
  email,
  roles,
  photo,
}: {
  readonly action: (state: ActionState, data: FormData) => Promise<ActionState>;
  readonly words: ProfileWords;
  readonly name: string;
  readonly email: string;
  readonly roles: string;
  readonly photo: string | null;
}) {
  const [state, run, pending] = useActionState(action, IDLE);
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const shown = removed ? null : (preview ?? photo);

  return (
    <form action={run} className="space-y-5">
      <div className="flex items-center gap-5">
        <UserAvatar name={name} photo={shown} className="h-20 w-20 text-xl" />
        <div className="space-y-2">
          <p className="text-sm font-medium">{words.photoTitle}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => file.current?.click()}>
              <Camera aria-hidden="true" /> {words.choose}
            </Button>
            {shown !== null && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPreview(null);
                  setRemoved(true);
                  if (file.current !== null) file.current.value = "";
                }}
              >
                {words.remove}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{words.hint}</p>
        </div>
        <input
          ref={file}
          id="f-photo"
          name="photo"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          aria-label={words.choose}
          onChange={(event) => {
            const picked = event.target.files?.[0];
            setRemoved(false);
            setPreview(picked === undefined ? null : URL.createObjectURL(picked));
          }}
        />
        {removed && <input type="hidden" name="remove" value="on" />}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="f-email">{words.email}</Label>
          <Input id="f-email" value={email} disabled readOnly />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-role">{words.role}</Label>
          <Input id="f-role" value={roles} disabled readOnly />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-name">{words.name}</Label>
        <Input id="f-name" name="name" defaultValue={name} required maxLength={80} />
      </div>

      <div className="flex flex-col items-stretch gap-3">
        <Button type="submit" disabled={pending} className="h-11 w-full justify-center text-base">
          {pending ? words.saving : words.save}
        </Button>
        <p
          role="status"
          aria-live="polite"
          className={`text-center text-sm ${state.ok === false ? "text-destructive" : "text-emerald-700"}`}
        >
          {state.message}
        </p>
      </div>
    </form>
  );
}
