"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Flag, type Country } from "@/components/site/flags";

export interface PersonView {
  readonly name: string;
  readonly role: string;
  readonly designation?: string;
  /** Department and university lines, already in the visitor's language. */
  readonly lines: readonly string[];
  readonly photo: string;
  readonly country: Country;
  readonly countryLabel: string;
}

export interface TeamLabels {
  readonly open: string;
  readonly close: string;
  readonly previous: string;
  readonly next: string;
}

/** Fades a card in the first time it scrolls into view. Cards stay visible without scripting or with reduced motion. */
function useReveal() {
  const ref = useRef<HTMLLIElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
    };
  }, []);
  return { ref, shown };
}

function Card({
  p,
  index,
  labels,
  onOpen,
}: {
  readonly p: PersonView;
  readonly index: number;
  readonly labels: TeamLabels;
  readonly onOpen: () => void;
}) {
  const { ref, shown } = useReveal();
  return (
    <li
      ref={ref}
      style={{ transitionDelay: `${String((index % 3) * 80)}ms` }}
      className={`transition-all duration-700 ease-out motion-reduce:transition-none ${
        shown ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0 motion-reduce:opacity-100"
      }`}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={`${p.name}, ${p.role}. ${labels.open}`}
        className="group relative flex h-full w-full flex-col overflow-hidden rounded-2xl bg-card text-left shadow-sm ring-1 ring-border outline-none transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:ring-primary/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <div className="relative aspect-[4/5] overflow-hidden bg-muted">
          <Image
            src={p.photo}
            alt=""
            width={3072}
            height={3840}
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
            className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.05]"
          />
          <span className="absolute right-3 top-3 flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-neutral-900 shadow-md ring-1 ring-black/10">
            <Flag country={p.country} />
            {p.countryLabel}
          </span>
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-5 pb-5 pt-16 text-white">
            <h3 className="text-xl font-semibold leading-snug">{p.name}</h3>
            <p className="mt-0.5 text-sm font-medium text-emerald-200">{p.role}</p>
            {p.designation !== undefined && (
              <p className="text-sm text-white/85">{p.designation}</p>
            )}
            <span className="mt-3 block h-0.5 w-8 rounded bg-emerald-300 transition-all duration-300 group-hover:w-16" />
          </div>
        </div>
        {p.lines.length > 0 && (
          <p className="px-5 py-3.5 text-xs leading-relaxed text-muted-foreground">
            {p.lines.map((l, i) => (
              <span key={l}>
                {i > 0 && <br />}
                {l}
              </span>
            ))}
          </p>
        )}
      </button>
    </li>
  );
}

/** A grid of people. A card opens a larger view of the person; arrows or the arrow keys move to the next one. */
export function TeamGrid({
  people,
  labels,
  className,
}: {
  readonly people: readonly PersonView[];
  readonly labels: TeamLabels;
  readonly className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState<number | null>(null);

  const open = (i: number) => {
    setCurrent(i);
    dialog.current?.showModal();
    // Focus lands on the arrows at the bottom; start the card at its top.
    if (dialog.current) dialog.current.scrollTop = 0;
  };
  const close = useCallback(() => dialog.current?.close(), []);
  const step = useCallback(
    (by: number) => {
      setCurrent((c) => (c === null ? c : (c + by + people.length) % people.length));
    },
    [people.length],
  );

  useEffect(() => {
    if (current === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [current, step]);

  const p = current === null ? undefined : people[current];
  return (
    <>
      <ul className={className}>
        {people.map((person, i) => (
          <Card
            key={person.name}
            p={person}
            index={i}
            labels={labels}
            onOpen={() => {
              open(i);
            }}
          />
        ))}
      </ul>

      <dialog
        ref={dialog}
        onClose={() => {
          setCurrent(null);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
        aria-label={p?.name}
        className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(94vw,52rem)] overflow-y-auto overscroll-contain rounded-2xl border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm"
      >
        {/* Sticky and zero-height, so the button stays in view when a short screen scrolls the card. */}
        <div className="sticky top-0 z-10 flex h-0 justify-end overflow-visible">
          <button
            type="button"
            onClick={close}
            aria-label={labels.close}
            className="mt-3 mr-3 h-fit rounded-full bg-background/90 p-2 shadow transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {p !== undefined && (
          <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="relative aspect-[4/5] bg-muted md:aspect-auto md:min-h-[26rem]">
              <Image
                key={p.photo}
                src={p.photo}
                alt={p.name}
                fill
                sizes="(min-width: 768px) 26rem, 94vw"
                className="object-cover object-top"
              />
            </div>
            <div className="flex flex-col justify-center gap-3 p-7 md:p-9">
              <span className="flex w-fit items-center gap-2 rounded-full border bg-white px-3 py-1.5 text-sm font-medium text-neutral-900">
                <Flag country={p.country} />
                {p.countryLabel}
              </span>
              <h2 className="text-2xl font-bold leading-tight tracking-tight">{p.name}</h2>
              <p className="text-base font-medium text-primary">{p.role}</p>
              {p.designation !== undefined && <p className="text-foreground/80">{p.designation}</p>}
              {p.lines.map((l) => (
                <p key={l} className="text-muted-foreground">
                  {l}
                </p>
              ))}
              <div className="sticky bottom-0 -mx-7 mt-4 flex items-center gap-2 bg-card px-7 py-3 md:-mx-9 md:px-9">
                <button
                  type="button"
                  onClick={() => {
                    step(-1);
                  }}
                  aria-label={labels.previous}
                  className="rounded-full border p-2 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    step(1);
                  }}
                  aria-label={labels.next}
                  className="rounded-full border p-2 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="ml-auto text-sm text-muted-foreground">
                  {(current ?? 0) + 1} / {people.length}
                </span>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
