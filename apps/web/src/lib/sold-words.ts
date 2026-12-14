/** How a sold plot reads to the person looking: to everyone "sold", to its seller and buyer more. */
export type SoldKind = "sold" | "sold_by_you" | "owned_by_you";

export const soldWords = (tr: (key: string) => string, kind: SoldKind): string =>
  kind === "owned_by_you"
    ? tr("You own this plot")
    : kind === "sold_by_you"
      ? tr("You sold this plot")
      : tr("Sold");
