import { Download, LoaderCircle, RotateCcw, Scan, Tags, ZoomIn } from "lucide-react";
import { useState } from "react";
import { useTr } from "@/components/i18n/tr-provider";
import { cn } from "@/lib/utils";

interface Props {
  readonly capture: () => Promise<Blob> | undefined;
  readonly filename: string;
  readonly mode: "close" | "full";
  readonly ready: boolean;
  readonly labels: boolean;
  readonly onToggle: () => void;
  readonly onView: () => void;
  readonly onReset: () => void;
}

export function SceneControls({
  mode,
  ready,
  labels,
  onToggle,
  onView,
  onReset,
  capture,
  filename,
}: Props) {
  const tr = useTr();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 40));
      const image = await capture();
      if (!image) return;
      const link = document.createElement("a");
      const url = URL.createObjectURL(image);
      link.href = url;
      link.download = `carbon-iq-${filename}-8k.jpg`;
      link.click();
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 30000);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  const CameraIcon = mode === "close" ? ZoomIn : Scan;
  const button =
    "flex flex-col items-center justify-center gap-1 px-1 py-2 disabled:opacity-50 sm:flex-row sm:gap-1.5 sm:px-3 sm:py-1.5";
  return (
    <div className="grid w-full grid-cols-[1fr_0.8fr_1.3fr_0.62fr] overflow-hidden rounded-lg border bg-background text-xs shadow-sm sm:flex sm:w-auto sm:text-sm">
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
      <button
        type="button"
        className={cn(button, "border-l hover:bg-muted")}
        disabled={!ready || saving}
        title={tr("Save 8K image")}
        aria-label={tr("Save 8K image")}
        onClick={() => {
          void save();
        }}
      >
        {saving ? (
          <LoaderCircle className="h-4 w-4 animate-spin" />
        ) : (
          <Download className="h-4 w-4" />
        )}{" "}
        8K
      </button>
      {failed && (
        <span role="alert" className="col-span-full p-2">
          {tr("Could not save image")}
        </span>
      )}
    </div>
  );
}
