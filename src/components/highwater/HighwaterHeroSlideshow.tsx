"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";

export type HeroSlide = {
  src: string;
  mobileSrc?: string;
  alt: string;
};

const SLIDE_MS = 6000;
const FADE_MS = 1500;

/**
 * Cinematic homepage hero background — crossfade only.
 * Headline/CTA remain in the parent; this component owns photography + controls.
 */
export function HighwaterHeroSlideshow({
  slides,
  className,
}: {
  slides: HeroSlide[];
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduceMotion(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (reduceMotion || paused || slides.length < 2) return;
    timerRef.current = window.setTimeout(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, SLIDE_MS);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [index, paused, reduceMotion, slides.length]);

  if (!slides.length) return null;

  return (
    <div
      className={cn("absolute inset-0 overflow-hidden", className)}
      aria-roledescription="carousel"
      aria-label="Lifestyle photography slideshow"
    >
      {slides.map((slide, i) => {
        const active = i === index;
        return (
          <div
            key={slide.src}
            className={cn(
              "absolute inset-0",
              reduceMotion
                ? active
                  ? "opacity-100"
                  : "pointer-events-none opacity-0"
                : "transition-opacity ease-in-out",
            )}
            style={
              reduceMotion
                ? undefined
                : {
                    opacity: active ? 1 : 0,
                    transitionDuration: `${FADE_MS}ms`,
                  }
            }
            aria-hidden={!active}
          >
            <div
              className={cn(
                "absolute inset-0",
                !reduceMotion && active && "hw-hero-kenburns",
              )}
            >
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                priority={i === 0}
                sizes="100vw"
                className="object-cover object-center"
                quality={80}
              />
            </div>
          </div>
        );
      })}

      {/* Midnight navy readability overlay — consistent across slides */}
      <div
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,rgba(11,22,38,0.88)_0%,rgba(23,40,62,0.62)_48%,rgba(11,22,38,0.34)_100%)]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[var(--hw-ivory)] to-transparent"
        aria-hidden
      />

      <div className="absolute bottom-6 left-5 z-10 flex items-center gap-3 md:bottom-8 md:left-auto md:right-[max(1.25rem,calc((100vw-1180px)/2+1.25rem))]">
        <div className="flex items-center gap-2" role="tablist" aria-label="Slides">
          {slides.map((slide, i) => (
            <button
              key={slide.src}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show slide ${i + 1}: ${slide.alt}`}
              className={cn(
                "h-2.5 w-2.5 rounded-full transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hw-champagne)]",
                i === index
                  ? "bg-[var(--hw-champagne)]"
                  : "bg-[color-mix(in_srgb,var(--hw-champagne)_35%,transparent)] hover:bg-[color-mix(in_srgb,var(--hw-champagne)_65%,transparent)]",
              )}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
        {!reduceMotion ? (
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--hw-champagne)_45%,transparent)] bg-[rgba(11,22,38,0.45)] text-[var(--hw-champagne)] backdrop-blur-sm transition hover:bg-[rgba(11,22,38,0.65)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hw-champagne)]"
            aria-label={paused ? "Play slideshow" : "Pause slideshow"}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? (
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
            ) : (
              <Pause className="h-3.5 w-3.5 fill-current" aria-hidden />
            )}
          </button>
        ) : null}
      </div>

      <p className="sr-only" aria-live="polite">
        Slide {index + 1} of {slides.length}: {slides[index]?.alt}
      </p>
    </div>
  );
}
