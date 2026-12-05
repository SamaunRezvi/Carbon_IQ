import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./preview.css";

export const metadata: Metadata = {
  title: "Design preview | Carbon_IQ",
  robots: { index: false, follow: false },
};

export default function PreviewLayout({ children }: { readonly children: ReactNode }) {
  return (
    <div className="pv">
      <div className="pv-banner" role="note">
        Design preview. No login yet and nothing here can be saved. Figures are real where they are
        labelled Measured or Estimated.
      </div>
      {children}
    </div>
  );
}
