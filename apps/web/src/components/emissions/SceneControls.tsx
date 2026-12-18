import { RotateCcw, Scan, Tags, ZoomIn } from "lucide-react";
import { useTr } from "@/components/i18n/tr-provider";
import { cn } from "@/lib/utils";

interface Props {
  readonly mode: "close" | "full";
  readonly ready: boolean;
  readonly labels: boolean;
  readonly onToggle: () => void;
  readonly onView: () => void;
  readonly onReset: () => void;
}

export function SceneControls({ mode, ready, labels, onToggle, onView, onReset }: Props) {
  const tr = useTr();
  const CameraIcon = mode === "close" ? ZoomIn : Scan;
  const button =
    "flex flex-col items-center justify-center gap-1 px-1 py-2 disabled:opacity-50 sm:flex-row sm:gap-1.5 sm:px-3 sm:py-1.5";
  return (
    <div className="grid w-full grid-cols-[1fr_0.85fr_1.25fr] overflow-hidden rounded-lg border bg-background text-xs shadow-sm sm:flex sm:w-auto sm:text-sm">
      <button
        type="button"
        disabled={!ready}
        onClick={onView}
        className={cn(button, "border-r hover:bg-muted")}
      >
        <CameraIcon className="h-4 w-4" /> {mode === "close" ? tr("Close-up") : tr("Full view")}
      </button>
      <button
        type="button"
        aria-pressed={labels}
        onClick={onToggle}
        className={cn(
          button,
          "border-r",
          labels ? "bg-primary text-primary-foreground" : "hover:bg-muted",
        )}
      >
        <Tags className="h-4 w-4" /> {tr("Labels")}
      </button>
      <button
        type="button"
        disabled={!ready}
        onClick={onReset}
        className={cn(button, "hover:bg-muted")}
      >
        <RotateCcw className="h-4 w-4" /> {tr("Reset view")}
      </button>
    </div>
  );
}
