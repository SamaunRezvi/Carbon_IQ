import Link from "next/link";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { testRolesEnabled } from "@/lib/server/identity";
import { ROLE_KEYS, ROLES } from "@/lib/site-roles";

interface Props {
  readonly searchParams: Promise<{ mode?: string }>;
}

export default async function SignInPreview({ searchParams }: Props) {
  const { mode } = await searchParams;
  const signUp = mode === "up";
  const testing = testRolesEnabled();

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-16">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">
          {signUp ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {signUp
            ? "Choose your role when you register. A registry officer or regulator is set up by the operating body."
            : "Sign in to open your workspace."}
        </p>
      </div>

      {testing && (
        <Card className="gap-4 p-6">
          <div>
            <h2 className="text-lg font-semibold">Open a workspace with a test identity</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Test identities are switched on in this deployment only. What they do is kept in the
              sandbox ledger and can be cleared.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {ROLE_KEYS.map((key) => (
              <Button key={key} variant="outline" asChild>
                <Link href={`/dashboard/${key}`}>{ROLES[key].label}</Link>
              </Button>
            ))}
          </div>
        </Card>
      )}

      <Card className="gap-4 p-6">
        <div className="flex gap-2 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Accounts are not built yet. This page shows where sign-in will be.</p>
        </div>
        {signUp && (
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" disabled />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" disabled />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" disabled />
        </div>
        <Button disabled>{signUp ? "Sign up" : "Sign in"}</Button>
      </Card>

      <p className="text-center text-sm text-muted-foreground">
        {signUp ? "Already registered? " : "New here? "}
        <Link
          href={signUp ? "/sign-in" : "/sign-in?mode=up"}
          className="font-medium text-primary hover:underline"
        >
          {signUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
