import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Mangrove with prop roots before the red sun of the national flag, standing in water. */
export function Logo({ className }: { readonly className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5", className)}>
      <Image
        src="/brand/mark.svg"
        alt=""
        width={40}
        height={40}
        unoptimized
        className="h-10 w-10 shrink-0 drop-shadow-sm"
      />
      <span className="text-lg font-bold tracking-tight text-foreground">Carbon_IQ</span>
    </Link>
  );
}
