import { useCallback, useRef } from "react";
import type { OnScreen } from "@/lib/emissions3d/stage";

/** Keep the pin on its world point. Only its caption slides at the frame edges. */
export function useSceneLabels<Id extends string>() {
  const tags = useRef(new Map<Id, HTMLDivElement>());
  const onFrame = useCallback((points: readonly OnScreen<Id>[]) => {
    const shown = new Set<Id>();
    const placed: { left: number; right: number; top: number; bottom: number }[] = [];
    const anchors = tags.current;
    const first = anchors.values().next().value;
    const width = first?.offsetParent?.clientWidth ?? 0;
    if (!width) return;
    for (const p of points) {
      const tag = anchors.get(p.id);
      if (!tag || !p.shown) continue;
      const w = tag.offsetWidth;
      const h = tag.offsetHeight;
      if (w > width - 16 || p.y < h + 6) continue;
      const left = Math.min(width - w - 8, Math.max(8, p.x - w / 2));
      const top = p.y - h;
      if (
        placed.some(
          (b) =>
            left < b.right + 6 && left + w > b.left - 6 && top < b.bottom + 4 && p.y > b.top - 4,
        )
      )
        continue;
      placed.push({ left, right: left + w, top, bottom: p.y });
      shown.add(p.id);
      tag.style.transform = `translate3d(${String(Math.round(p.x))}px,${String(Math.round(p.y))}px,0)`;
      tag.style.setProperty("--caption-offset", `${String(Math.round(left + w / 2 - p.x))}px`);
    }
    for (const [id, tag] of anchors) tag.style.visibility = shown.has(id) ? "visible" : "hidden";
  }, []);
  return { tags, onFrame };
}
