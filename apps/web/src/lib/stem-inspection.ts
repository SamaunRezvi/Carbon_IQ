/**
 * What the source paper says about how each stem was measured, and checks of a stem against
 * it. Only what the paper states is given; what it leaves out is said to be left out.
 * Uddin, Abdul Aziz and Lovelock (2023), Global Change Biology 29: 3331-3346, sections 2.2 and
 * 2.3.
 */
import { tx, type Tr } from "./messages/workspace";

const english = tx("en");

export const SURVEY_METHOD = {
  cite: "Uddin, Abdul Aziz and Lovelock (2023), sections 2.2 and 2.3",
  /** Trees: diameter at breast height of 10 cm or more, in a 10 m radius plot. */
  treeMinDbh: 10,
  treeRadius: 10,
  /** Saplings: diameter under 10 cm and taller than 1.37 m, in a 3 m radius plot. */
  saplingMinHeight: 1.37,
  saplingRadius: 3,
  period: "January to June 2020",
  protocol: "Kauffman and Donato (2012)",
} as const;

/** Lines on how a stem of this kind was measured, each as the paper puts it. */
export function methodLines(kind: "tree" | "sapling", tr: Tr = english): string[] {
  const m = SURVEY_METHOD;
  return [
    kind === "tree"
      ? tr(
          "Trees, stems with a diameter at breast height of {d} cm or more, were recorded in a {r} m radius plot.",
          { d: m.treeMinDbh, r: m.treeRadius },
        )
      : tr(
          "Saplings, stems under {d} cm in diameter and taller than {h} m, were recorded in a {r} m radius plot.",
          { d: m.treeMinDbh, h: m.saplingMinHeight, r: m.saplingRadius },
        ),
    tr(
      "Diameter was taken at breast height; the plots were measured from {period}, following {protocol}.",
      { period: tr(m.period), protocol: m.protocol },
    ),
    tr(
      "The paper and the data set do not say at what height on the stem breast height was taken, or how height was measured. The protocol the paper followed takes diameter at 1.37 m above the ground (Kauffman and Donato 2012, pages 12 and 21), and the twin draws the band and the tape there.",
    ),
  ];
}

export interface Check {
  readonly label: string;
  readonly ok: boolean;
  readonly note: string;
}

/** Checks of one stem's record against the size classes of the paper. */
export function stemChecks(
  kind: "tree" | "sapling",
  stem: { readonly dbh: number; readonly height: number },
  tr: Tr = english,
): Check[] {
  const m = SURVEY_METHOD;
  const d = stem.dbh;
  const min = m.treeMinDbh;
  if (kind === "tree") {
    const ok = stem.dbh >= m.treeMinDbh;
    return [
      {
        label: tr("Size class"),
        ok,
        note: ok
          ? tr("Diameter {d} cm, at least the {min} cm the paper sets for trees.", { d, min })
          : tr("Diameter {d} cm, under the {min} cm the paper sets for trees. Kept as published.", {
              d,
              min,
            }),
      },
    ];
  }
  const small = stem.dbh < m.treeMinDbh;
  const tall = stem.height > m.saplingMinHeight;
  return [
    {
      label: tr("Size class"),
      ok: small,
      note: small
        ? tr("Diameter {d} cm, under the {min} cm that makes a tree.", { d, min })
        : tr(
            "Diameter {d} cm, at or over the {min} cm that makes a tree, yet recorded as a sapling. Kept as published.",
            { d, min },
          ),
    },
    {
      label: tr("Height"),
      ok: tall,
      note: tall
        ? tr("{h} m tall, over the {s} m the paper sets for saplings.", {
            h: stem.height,
            s: m.saplingMinHeight,
          })
        : tr(
            "Recorded {h} m tall, not over the {s} m the paper sets for saplings, so its diameter cannot have been taken at breast height. Kept as published.",
            { h: stem.height, s: m.saplingMinHeight },
          ),
    },
  ];
}

/** Whether any check of the stem fails. */
export const flagged = (
  kind: "tree" | "sapling",
  stem: { readonly dbh: number; readonly height: number },
): boolean => stemChecks(kind, stem).some((c) => !c.ok);
