"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useTr } from "@/components/i18n/tr-provider";
import { PHOTOS } from "@/lib/places";

const SLIDES = [PHOTOS.guliakhali, PHOTOS.barguna2, PHOTOS.nijhum1] as const;
const SLIDE_MS = 6000;

export function HeroSlider() {
  const tr = useTr();
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % SLIDES.length);
    }, SLIDE_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const current = SLIDES[active] ?? SLIDES[0];

  return (
    <div className="absolute inset-0">
      {SLIDES.map((slide, i) => (
        <div
          key={slide.src}
          className="absolute inset-0 transition-opacity duration-1000 ease-in-out"
          style={{ opacity: i === active ? 1 : 0 }}
          aria-hidden={i !== active}
        >
          <Image
            src={slide.src}
            alt={`Mangrove forest at ${slide.place}, Bangladesh`}
            fill
            sizes="100vw"
            className="object-cover"
            preload={i === 0}
          />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-primary/90 via-primary/55 via-40% to-transparent to-75%" />
      <div className="absolute inset-0 bg-gradient-to-t from-primary/40 via-transparent to-transparent" />
      <p className="absolute right-4 bottom-3 z-10 max-w-[70%] text-right text-xs text-primary-foreground/80">
        {tr("Photo:")} {current.place}, {current.author},{" "}
        <a href={current.page} className="underline" target="_blank" rel="noreferrer">
          {current.licence}
        </a>
        . {tr("The area, not a surveyed plot.")}
      </p>
    </div>
  );
}
