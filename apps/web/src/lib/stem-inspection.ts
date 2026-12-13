/**
 * What the source paper says about how each stem was measured, and checks of a stem against
 * it. Only what the paper states is given; what it leaves out is said to be left out.
 * Uddin, Abdul Aziz and Lovelock (2023), Global Change Biology 29: 3331-3346, sections 2.2 and
 * 2.3.
 */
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
export function methodLines(kind: "tree" | "sapling"): string[] {
  const m = SURVEY_METHOD;
  return [
    kind === "tree"
      ? `Trees, stems with a diameter at breast height of ${String(m.treeMinDbh)} cm or more, were recorded in a ${String(m.treeRadius)} m radius plot.`
      : `Saplings, stems under ${String(m.treeMinDbh)} cm in diameter and taller than ${String(m.saplingMinHeight)} m, were recorded in a ${String(m.saplingRadius)} m radius plot.`,
    `Diameter was taken at breast height; the plots were measured from ${m.period}, following ${m.protocol}.`,
    "The paper and the data set do not say at what height on the stem breast height was taken, or how height was measured. The protocol the paper followed takes diameter at 1.37 m above the ground (Kauffman and Donato 2012, pages 12 and 21), and the twin draws the band and the tape there.",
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
): Check[] {
  const m = SURVEY_METHOD;
  const d = `${String(stem.dbh)} cm`;
  if (kind === "tree") {
    const ok = stem.dbh >= m.treeMinDbh;
    return [
      {
        label: "Size class",
        ok,
        note: ok
          ? `Diameter ${d}, at least the ${String(m.treeMinDbh)} cm the paper sets for trees.`
          : `Diameter ${d}, under the ${String(m.treeMinDbh)} cm the paper sets for trees. Kept as published.`,
      },
    ];
  }
  const small = stem.dbh < m.treeMinDbh;
  const tall = stem.height > m.saplingMinHeight;
  return [
    {
      label: "Size class",
      ok: small,
      note: small
        ? `Diameter ${d}, under the ${String(m.treeMinDbh)} cm that makes a tree.`
        : `Diameter ${d}, at or over the ${String(m.treeMinDbh)} cm that makes a tree, yet recorded as a sapling. Kept as published.`,
    },
    {
      label: "Height",
      ok: tall,
      note: tall
        ? `${String(stem.height)} m tall, over the ${String(m.saplingMinHeight)} m the paper sets for saplings.`
        : `Recorded ${String(stem.height)} m tall, not over the ${String(m.saplingMinHeight)} m the paper sets for saplings, so its diameter cannot have been taken at breast height. Kept as published.`,
    },
  ];
}

/** Whether any check of the stem fails. */
export const flagged = (
  kind: "tree" | "sapling",
  stem: { readonly dbh: number; readonly height: number },
): boolean => stemChecks(kind, stem).some((c) => !c.ok);
