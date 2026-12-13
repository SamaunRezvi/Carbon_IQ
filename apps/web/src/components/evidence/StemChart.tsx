import { heightColour } from "@/lib/twin/evidence";

export interface ChartStem {
  readonly tag: string;
  readonly height: number;
}

const W = 640;
const H = 200;
const LEFT = 36;
const RIGHT = 8;
const TOP = 10;
const BOTTOM = 30;

/**
 * Measured stem heights of one plot, one bar per stem in record order, coloured on the scale
 * of the twin's evidence view. Only recorded values are drawn: no positions, no crowns.
 */
export function StemChart({ plotId, stems }: { plotId: string; stems: readonly ChartStem[] }) {
  if (stems.length === 0) return null;
  const tallest = Math.max(...stems.map((s) => s.height));
  const top = Math.max(Math.ceil(tallest / 5) * 5, 5);
  const ticks = Array.from({ length: top / 5 + 1 }, (_, i) => i * 5);
  const plotW = W - LEFT - RIGHT;
  const plotH = H - TOP - BOTTOM;
  const band = plotW / stems.length;
  const bar = Math.max(Math.min(band * 0.7, 28), 1.5);
  const y = (m: number): number => TOP + plotH - (m / top) * plotH;
  // Every tag fits up to about 40 stems; beyond that every second one is written.
  const every = stems.length > 40 ? 2 : 1;
  const label = `Measured heights of the ${String(stems.length)} stems of plot ${plotId}, tallest ${tallest.toFixed(1)} m`;

  return (
    <svg
      viewBox={`0 0 ${String(W)} ${String(H)}`}
      role="img"
      aria-label={label}
      className="h-auto w-full max-w-2xl break-inside-avoid"
    >
      <title>{label}</title>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} stroke="#d7dcd8" strokeWidth={0.6} />
          <text x={LEFT - 5} y={y(t) + 3.5} textAnchor="end" fontSize={10} fill="#4b5a52">
            {t}
          </text>
        </g>
      ))}
      <text
        x={10}
        y={TOP + plotH / 2}
        fontSize={10}
        fill="#4b5a52"
        textAnchor="middle"
        transform={`rotate(-90 10 ${String(TOP + plotH / 2)})`}
      >
        Height (m)
      </text>
      {stems.map((s, i) => {
        const x = LEFT + band * i + (band - bar) / 2;
        return (
          <g key={s.tag}>
            <rect
              x={x}
              y={y(s.height)}
              width={bar}
              height={Math.max(y(0) - y(s.height), 0.5)}
              fill={heightColour(s.height / tallest)}
              stroke="#1b211e"
              strokeWidth={0.4}
            >
              <title>{`${s.tag}: ${String(s.height)} m`}</title>
            </rect>
            {i % every === 0 && (
              <text
                x={x + bar / 2}
                y={H - BOTTOM + 12}
                textAnchor="middle"
                fontSize={stems.length > 24 ? 7 : 9}
                fill="#1b211e"
              >
                {s.tag}
              </text>
            )}
          </g>
        );
      })}
      <line x1={LEFT} x2={W - RIGHT} y1={y(0)} y2={y(0)} stroke="#1b211e" strokeWidth={0.8} />
      <text x={LEFT} y={H - 4} fontSize={9} fill="#4b5a52">
        Stems in record order: trees (T) then saplings (S). Colour follows height, as in the
        evidence view.
      </text>
    </svg>
  );
}
