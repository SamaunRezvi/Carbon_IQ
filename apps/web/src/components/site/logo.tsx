import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export const NAME = "C6·71";
export const TAGLINE = "Evidence for Bangladesh's Carbon Future";

/** The C6·71 emblem with the name set in Times New Roman, the red dot taken from the flag. */
export function Logo({
  className,
  tone = "light",
}: {
  readonly className?: string;
  readonly tone?: "light" | "dark";
}) {
  return (
    <Link href="/" aria-label={`${NAME} home`} className={cn("flex items-center gap-3", className)}>
      <Image
        src="/brand/emblem.webp"
        alt=""
        width={614}
        height={616}
        sizes="48px"
        className="h-12 w-12 shrink-0"
      />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "flex items-center text-[1.65rem] font-bold tracking-tight",
            tone === "light" ? "text-[#0d3b26]" : "text-white",
          )}
        >
          C6
          <span
            aria-hidden
            className="mx-[0.14em] h-[0.26em] w-[0.26em] rounded-full bg-[#c8102e]"
          />
          71
        </span>
        <span
          className={cn(
            "mt-1 hidden text-[0.68rem] italic sm:block",
            tone === "light" ? "text-[#0d3b26]/80" : "text-white/70",
          )}
        >
          {TAGLINE}
        </span>
      </span>
    </Link>
  );
}
