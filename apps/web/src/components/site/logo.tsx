import Link from "next/link";
import { Trees } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className }: { readonly className?: string }) {
  return (
    <Link href="/preview" className={cn("flex items-center gap-2", className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Trees className="h-5 w-5" strokeWidth={2.5} />
      </span>
      <span className="text-lg font-bold tracking-tight text-foreground">Carbon_IQ</span>
    </Link>
  );
}
