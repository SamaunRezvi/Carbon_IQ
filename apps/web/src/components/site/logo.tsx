import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export const NAME = "C6·BD";
export const TAGLINE = "Evidence for Bangladesh's Carbon Future";

/**
 * The C6·BD emblem with the name set in Times New Roman. The red dot is the flag's red and the
 * gold rule repeats the line under the name in the supplied logo.
 */
export function Logo({
  className,
  tone = "light",
  compact = false,
  wrap = false,
}: {
  readonly className?: string;
  /** For a narrow column such as the dashboard menu: smaller mark, tagline wraps. */
  readonly compact?: boolean;
  /** In a column that can be narrower than the tagline: the tagline may wrap. */
  readonly wrap?: boolean;
  readonly tone?: "light" | "dark";
}) {
  const light = tone === "light";
  return (
    <Link
      href="/"
      className={cn("group flex items-center gap-3", !compact && "max-sm:gap-2", className)}
    >
      <Image
        src="/brand/emblem.webp"
        alt=""
        width={614}
        height={616}
        sizes="64px"
        className={cn(
          "h-12 w-12 shrink-0 transition-transform group-hover:scale-105",
          !compact && "max-sm:h-10 max-sm:w-10 sm:h-[3.75rem] sm:w-[3.75rem]",
          light
            ? "drop-shadow-[0_3px_6px_rgba(13,59,38,0.35)]"
            : "drop-shadow-[0_0_10px_rgba(255,255,255,0.18)]",
        )}
      />
      <span className={cn("flex flex-col", (compact || wrap) && "min-w-0")}>
        <span
          className={cn(
            "flex items-center text-[1.75rem] leading-none font-bold tracking-tight",
            !compact && "max-sm:text-[1.5rem] sm:text-[2.15rem]",
            light ? "text-[#0d3b26]" : "text-white",
          )}
        >
          C6
          <span
            aria-hidden
            className="mx-[0.12em] h-[0.24em] w-[0.24em] rounded-full bg-[#c8102e] shadow-[0_0_0_1px_rgba(200,16,46,0.25)]"
          />
          <span className="sr-only">·</span>
          BD
        </span>
        <span
          aria-hidden
          className={cn(
            "mt-1 h-px w-full bg-gradient-to-r from-[#c8102e] via-[#b8963e] to-[#b8963e]/40",
            !compact && "hidden sm:block",
          )}
        />
        <span
          className={cn(
            "mt-1 text-[0.85rem] font-semibold italic",
            compact || wrap ? "leading-tight" : "hidden leading-none whitespace-nowrap sm:block",
            light ? "text-[#0d3b26]/85" : "text-white/80",
          )}
        >
          {TAGLINE}
        </span>
      </span>
    </Link>
  );
}
