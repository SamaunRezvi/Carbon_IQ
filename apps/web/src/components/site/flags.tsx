/** Small flags drawn as SVG so they look the same on every device. */
export type Country = "BD" | "DE";

export const COUNTRY_NAME: Readonly<Record<Country, string>> = {
  BD: "Bangladesh",
  DE: "Germany",
};

export function Flag({
  country,
  className,
}: {
  readonly country: Country;
  readonly className?: string;
}) {
  return (
    <svg
      viewBox="0 0 30 18"
      width="30"
      height="18"
      role="img"
      shapeRendering="geometricPrecision"
      aria-label={COUNTRY_NAME[country]}
      className={className ?? "rounded-[3px] shadow-sm ring-1 ring-black/25"}
    >
      {country === "BD" ? (
        <>
          <rect width="30" height="18" fill="#006a4e" />
          <circle cx="13.5" cy="9" r="6" fill="#f42a41" />
        </>
      ) : (
        <>
          <rect width="30" height="6" fill="#000000" />
          <rect y="6" width="30" height="6" fill="#dd0000" />
          <rect y="12" width="30" height="6" fill="#ffce00" />
        </>
      )}
    </svg>
  );
}
