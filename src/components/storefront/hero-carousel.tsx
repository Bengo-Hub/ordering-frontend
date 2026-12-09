"use client";

/**
 * The retail home hero: one slide at a time, full width of its column, rounded, with arrows,
 * dots, swipe and autoplay. Autoplay pauses on hover and keyboard focus, stops for good once the
 * customer pauses it, and never runs when the device asks for reduced motion. Slides come from
 * lib/hero-slides (promo banners, then store facts, then generic shopping slides).
 */

import {
  Award,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  MapPin,
  Package,
  Pause,
  Play,
  ShieldCheck,
  Store,
  Tag,
  Truck,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MediaImage } from "@bengo-hub/shared-ui-lib/media";

import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { useCountdown } from "@/hooks/use-countdown";
import type { HeroSlide, HeroTone } from "@/lib/hero-slides";
import { cn, getMediaUrl } from "@/lib/utils";

const TONE_CLASSES: Record<HeroTone, string> = {
  brand: "bg-gradient-to-br from-primary via-primary to-night text-primary-foreground",
  night: "bg-gradient-to-br from-night via-night to-primary/80 text-white",
  accent: "bg-gradient-to-br from-orange-700 via-rose-700 to-rose-900 text-white",
  emerald: "bg-gradient-to-br from-emerald-700 via-teal-800 to-teal-950 text-white",
  sky: "bg-gradient-to-br from-sky-700 via-indigo-800 to-indigo-950 text-white",
};

const ICONS = {
  store: Store,
  tag: Tag,
  truck: Truck,
  pin: MapPin,
  shield: ShieldCheck,
  package: Package,
  grid: LayoutGrid,
  award: Award,
} as const;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(cb: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(REDUCED_MOTION);
  mq.addEventListener?.("change", cb);
  return () => mq.removeEventListener?.("change", cb);
}

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => (typeof window !== "undefined" && !!window.matchMedia?.(REDUCED_MOTION).matches) || false,
    () => true, // server: assume reduced so nothing animates before hydration
  );
}

interface HeroCarouselProps {
  slides: HeroSlide[];
  className?: string;
  /** Time on each slide while autoplaying. */
  intervalMs?: number;
  label?: string;
}

export function HeroCarousel({
  slides,
  className,
  intervalMs = 6000,
  label = "Featured",
}: HeroCarouselProps) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const reducedMotion = useReducedMotion();
  const touchX = useRef<number | null>(null);

  const count = slides.length;
  const active = count > 0 ? index % count : 0;
  const playing = count > 1 && !reducedMotion && !stopped && !hovered && !focused;

  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), intervalMs);
    return () => window.clearInterval(t);
  }, [playing, count, intervalMs]);

  if (count === 0) return null;

  const go = (i: number) => setIndex(((i % count) + count) % count);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      data-testid="hero-carousel"
      className={cn("group/hero relative h-full overflow-hidden rounded-3xl", className)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(active + 1);
        else if (e.key === "ArrowLeft") go(active - 1);
      }}
      onTouchStart={(e) => {
        touchX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        const end = e.changedTouches[0]?.clientX;
        if (start == null || end == null) return;
        const dx = end - start;
        if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1));
      }}
    >
      <div
        className={cn(
          "flex h-full",
          !reducedMotion && "transition-transform duration-500 ease-out",
        )}
        style={{ transform: `translateX(-${active * 100}%)` }}
        aria-live={playing ? "off" : "polite"}
      >
        {slides.map((slide, i) => (
          <HeroSlideView
            key={slide.id}
            slide={slide}
            position={i + 1}
            total={count}
            current={i === active}
            eager={i === 0}
          />
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(active - 1)}
            aria-label="Previous slide"
            className="absolute left-3 top-1/2 z-20 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-night shadow-lg transition hover:bg-white focus-visible:opacity-100 group-hover/hero:opacity-100 md:flex md:opacity-0"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => go(active + 1)}
            aria-label="Next slide"
            className="absolute right-3 top-1/2 z-20 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-night shadow-lg transition hover:bg-white focus-visible:opacity-100 group-hover/hero:opacity-100 md:flex md:opacity-0"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>

          <div className="absolute inset-x-0 bottom-2 z-20 flex items-center justify-center gap-0.5 sm:bottom-3">
            {!reducedMotion && (
              <button
                type="button"
                onClick={() => setStopped((s) => !s)}
                aria-label={stopped ? "Play slides" : "Pause slides"}
                className="mr-1 flex size-6 items-center justify-center rounded-full bg-black/30 text-white transition hover:bg-black/50"
              >
                {stopped ? (
                  <Play className="size-3 fill-current" aria-hidden />
                ) : (
                  <Pause className="size-3 fill-current" aria-hidden />
                )}
              </button>
            )}
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === active ? "true" : undefined}
                className="flex size-6 items-center justify-center"
              >
                <span
                  className={cn(
                    "block h-2 rounded-full bg-white shadow transition-all",
                    i === active ? "w-6 opacity-100" : "w-2 opacity-60",
                  )}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function HeroSlideView({
  slide,
  position,
  total,
  current,
  eager,
}: {
  slide: HeroSlide;
  position: number;
  total: number;
  current: boolean;
  eager: boolean;
}) {
  const custom = !!slide.backgroundColor;
  const textColor = slide.textColor || (custom ? "#000000" : undefined);
  const countdown = useCountdown(slide.isFlashSale ? (slide.endAt ?? null) : null);
  const Icon = slide.icon ? ICONS[slide.icon] : null;
  const photo = slide.imageUrl && getMediaUrl(slide.imageUrl) ? slide.imageUrl : undefined;

  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={`${position} of ${total}: ${slide.title}`}
      aria-hidden={!current}
      inert={!current}
      data-slide-kind={slide.kind}
      data-slide-id={slide.id}
      className={cn(
        "relative flex h-full w-full shrink-0 overflow-hidden",
        !custom && TONE_CLASSES[slide.tone],
      )}
      style={custom ? { backgroundColor: slide.backgroundColor, color: textColor } : undefined}
    >
      {/* Soft shapes for depth; purely decorative. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-white/10 sm:size-80"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-24 right-1/3 size-48 rounded-full bg-white/5"
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-center gap-1.5 px-5 pb-9 pt-5 sm:gap-2 sm:px-8 md:px-16">
        {(slide.eyebrow || slide.isFlashSale) && (
          <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider opacity-90 sm:text-xs">
            {slide.isFlashSale ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2 py-0.5 text-destructive-foreground">
                <Zap className="size-3 fill-current" aria-hidden /> Flash sale
              </span>
            ) : Icon ? (
              <Icon className="size-4" aria-hidden />
            ) : null}
            {slide.eyebrow}
            {countdown && (
              <span className="rounded-full bg-black/70 px-2 py-0.5 normal-case text-white">
                {countdown}
              </span>
            )}
          </p>
        )}
        <h2 className="line-clamp-2 font-display text-xl font-bold leading-tight sm:text-3xl md:text-4xl">
          {slide.title}
        </h2>
        {slide.subtitle && (
          <p className="line-clamp-2 max-w-md text-xs opacity-90 sm:text-sm md:text-base">
            {slide.subtitle}
          </p>
        )}
        {slide.chips && slide.chips.length > 0 && (
          <ul className="mt-1 hidden flex-wrap gap-2 sm:flex">
            {slide.chips.map((c) => (
              <li key={c.href}>
                <Link
                  href={c.href}
                  className="inline-flex min-h-8 items-center rounded-full bg-white/15 px-3 text-xs font-medium backdrop-blur transition hover:bg-white/25"
                >
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {slide.ctaText && (
          <Link
            href={slide.ctaLink}
            className={cn(
              "mt-2 inline-flex min-h-10 w-fit items-center rounded-full px-5 text-sm font-semibold shadow-md transition",
              custom
                ? "bg-white text-black hover:bg-white/90"
                : "bg-white text-night hover:bg-white/90",
            )}
          >
            {slide.ctaText}
          </Link>
        )}
      </div>

      <SlideVisual slide={slide} photo={photo} eager={eager} Icon={Icon} />
    </div>
  );
}

function SlideVisual({
  slide,
  photo,
  eager,
  Icon,
}: {
  slide: HeroSlide;
  photo: string | undefined;
  eager: boolean;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }> | null;
}) {
  if (photo) {
    return (
      <div className="relative w-2/5 shrink-0 sm:w-1/2">
        <ImageWithFallback
          src={photo}
          alt=""
          useCase={slide.useCase}
          fill
          className="object-cover"
          sizes="(max-width: 640px) 40vw, 400px"
          priority={eager}
        />
      </div>
    );
  }
  if (slide.logos && slide.logos.length > 0) {
    return (
      <div className="relative z-10 hidden w-2/5 shrink-0 items-center justify-center p-4 sm:flex md:p-8">
        <ul className="grid w-full max-w-xs grid-cols-2 gap-3 md:grid-cols-3">
          {slide.logos.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-label={l.name}
                className="flex aspect-[3/2] items-center justify-center rounded-xl bg-white p-2 shadow-md transition hover:scale-105"
              >
                <MediaImage
                  src={l.url}
                  alt={l.name}
                  displayWidth={120}
                  fit="contain"
                  className="max-h-full w-full object-contain"
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (slide.images && slide.images.length > 0) {
    const imgs = slide.images;
    return (
      <div
        aria-hidden
        className="relative z-10 flex w-[38%] shrink-0 items-center justify-center pr-4 sm:w-2/5 sm:pr-8"
      >
        <div className="relative aspect-square w-full max-w-[260px]">
          {imgs.map((src, i) => (
            <div
              key={src}
              className={cn(
                "absolute overflow-hidden rounded-2xl bg-white shadow-xl ring-4 ring-white/80",
                i === 0 && "inset-[12%] z-20",
                i === 1 && "left-0 top-0 hidden size-[46%] -rotate-6 sm:block",
                i === 2 && "bottom-0 right-0 hidden size-[46%] rotate-6 sm:block",
              )}
            >
              <ImageWithFallback
                src={src}
                alt=""
                fill
                className="object-cover"
                sizes="200px"
                priority={eager && i === 0}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (!Icon) return null;
  return (
    <Icon
      className="pointer-events-none absolute -right-4 bottom-0 top-0 my-auto size-32 opacity-15 sm:right-6 sm:size-48 md:size-56"
      strokeWidth={1.25}
    />
  );
}
