"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTr } from "@/components/i18n/tr-provider";

export function PrintButton() {
  const tr = useTr();
  return (
    <Button
      variant="outline"
      className="print:hidden"
      onClick={() => {
        window.print();
      }}
    >
      <Printer /> {tr("Print or save as PDF")}
    </Button>
  );
}
