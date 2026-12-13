import { BREAST_HEIGHT } from "@/lib/breast-height";

/**
 * One stem drawn side on: its recorded height to scale, its diameter as a band, and the line at
 * breast height (1.37 m) where the diameter is taken. The stem is widened so its diameter shows.
 */
export function StemDiagram({
  dbh,
  height,
  tag,
}: {
  readonly dbh: number;
  readonly height: number;
  readonly tag: string;
}) {
  const ground = 186;
  const span = 156;
  const top = Math.max(height, 1.6);
  const y = (m: number): number => ground - (m / top) * span;
  const stemX = 74;
  const half = Math.min(Math.max(dbh * 0.32, 2.5), 13);
  const breast = y(BREAST_HEIGHT);
  const crown = y(height);
  return (
    <svg
      viewBox="0 0 260 200"
      role="img"
      aria-label={`${tag}: ${String(height)} m tall, ${String(dbh)} cm across at breast height`}
      className="h-auto w-full text-foreground"
    >
      <line x1="10" x2="250" y1={ground} y2={ground} stroke="currentColor" strokeOpacity="0.5" />
      <rect
        x={stemX - half}
        y={crown}
        width={half * 2}
        height={ground - crown}
        rx="1.5"
        fill="#8a6f55"
      />
      {/* Breast height as drawn in the twin. */}
      <line
        x1="22"
        x2="132"
        y1={breast}
        y2={breast}
        stroke="#c9a227"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />
      <text x="20" y={breast - 3} fontSize="9" fill="currentColor" fillOpacity="0.7">
        {BREAST_HEIGHT} m
      </text>
      {height > BREAST_HEIGHT && (
        <rect
          x={stemX - half - 2}
          y={breast - 2.5}
          width={half * 2 + 4}
          height="5"
          fill="#e8c93a"
        />
      )}
      {/* Height, from the ground to the top of the stem. */}
      <line x1="150" x2="150" y1={ground} y2={crown} stroke="currentColor" strokeWidth="1" />
      <line x1="145" x2="155" y1={crown} y2={crown} stroke="currentColor" />
      <line x1="145" x2="155" y1={ground} y2={ground} stroke="currentColor" />
      <text x="160" y={(ground + crown) / 2} fontSize="11" fill="currentColor">
        Height {height} m
      </text>
      {/* Diameter, where the band is. */}
      <text
        x="160"
        y={Math.min(Math.max(breast + 4, crown + 26), ground - 6)}
        fontSize="11"
        fill="currentColor"
      >
        Diameter {dbh} cm
      </text>
      <text x="10" y="198" fontSize="8.5" fill="currentColor" fillOpacity="0.6">
        Height to scale; the stem is widened so its diameter shows.
      </text>
    </svg>
  );
}
