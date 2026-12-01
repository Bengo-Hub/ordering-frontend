"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SlideToConfirmProps {
  onConfirm: () => void;
  loading: boolean;
  disabled?: boolean;
  label?: string;
  total?: number;
}

const THRESHOLD = 0.85; // 85% of track width to confirm

export function SlideToConfirm({
  onConfirm,
  loading,
  disabled = false,
  label,
  total,
}: SlideToConfirmProps) {
  const displayLabel =
    label ||
    (total != null && total > 0 ? `Place Order - KES ${total.toLocaleString()}` : "Place Order");

  return (
    <>
      {/* Phones (including landscape): slide gesture, fixed to the bottom so it is always visible */}
      <div className="glass-bar fixed inset-x-0 bottom-0 z-30 border-t border-border/70 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        {disabled ? (
          <div className="flex h-14 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
            Select delivery address or pickup to continue
          </div>
        ) : (
          <SlideTrack onConfirm={onConfirm} loading={loading} label={displayLabel} />
        )}
      </div>

      {/* Desktop: regular button */}
      <div className="hidden md:block">
        <Button
          className="min-h-[48px] w-full"
          size="lg"
          onClick={onConfirm}
          disabled={loading || disabled}
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Placing Order...
            </>
          ) : (
            displayLabel
          )}
        </Button>
      </div>
    </>
  );
}

function SlideTrack({
  onConfirm,
  loading,
  label,
}: {
  onConfirm: () => void;
  loading: boolean;
  label: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  // How far along the track the thumb is (0 to 1), kept with the offset so render never reads the ref.
  const [progress, setProgress] = useState(0);
  const [prevLoading, setPrevLoading] = useState(loading);
  const startXRef = useRef(0);
  const thumbSize = 48;

  const getMaxOffset = useCallback(() => {
    if (!trackRef.current) return 200;
    return trackRef.current.clientWidth - thumbSize - 8; // 8px for padding
  }, []);

  // Pointer events cover touch, pen and mouse (a narrow desktop window gets the slider too);
  // pointer capture keeps the drag alive when the finger leaves the thumb.
  const handleTouchStart = useCallback(
    (e: React.PointerEvent) => {
      if (loading || confirmed) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsDragging(true);
      startXRef.current = e.clientX - offsetX;
    },
    [loading, confirmed, offsetX],
  );

  const handleTouchMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging || loading || confirmed) return;
      const maxOffset = getMaxOffset();
      const x = Math.max(0, Math.min(e.clientX - startXRef.current, maxOffset));
      setOffsetX(x);
      setProgress(maxOffset > 0 ? x / maxOffset : 0);
    },
    [isDragging, loading, confirmed, getMaxOffset],
  );

  const handleTouchEnd = useCallback(() => {
    if (!isDragging || loading || confirmed) return;
    setIsDragging(false);
    const maxOffset = getMaxOffset();
    if (offsetX / maxOffset >= THRESHOLD) {
      setConfirmed(true);
      setOffsetX(maxOffset);
      setProgress(1);
      onConfirm();
    } else {
      setOffsetX(0);
      setProgress(0);
    }
  }, [isDragging, loading, confirmed, offsetX, getMaxOffset, onConfirm]);

  // When loading finishes on an unconfirmed slide the thumb goes back, adjusted during render; a
  // confirmed slide stays (the parent navigates away on success).
  if (loading !== prevLoading) {
    setPrevLoading(loading);
    if (!loading && !confirmed) {
      setOffsetX(0);
      setProgress(0);
    }
  }

  return (
    <div
      ref={trackRef}
      className={cn(
        "relative flex h-14 items-center rounded-full px-1",
        confirmed || loading ? "bg-primary/20" : "bg-primary",
      )}
    >
      {/* Background label */}
      <span
        className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium text-primary-foreground"
        style={{ opacity: Math.max(0, 1 - progress * 2) }}
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" /> Placing Order...
          </span>
        ) : (
          <>Slide to confirm &mdash; {label}</>
        )}
      </span>

      {/* Draggable thumb */}
      {!loading && (
        <div
          role="button"
          tabIndex={0}
          aria-label={`Slide to confirm, ${label}. Press Enter to confirm without sliding.`}
          className={cn(
            // touch-none stops the page scrolling while the thumb is dragged
            "relative z-10 flex touch-none items-center justify-center rounded-full bg-white shadow-md",
            isDragging ? "scale-105" : "transition-transform",
          )}
          style={{
            width: thumbSize,
            height: thumbSize,
            transform: `translateX(${offsetX}px)`,
            transition: isDragging ? "none" : "transform 0.3s ease",
          }}
          onPointerDown={handleTouchStart}
          onPointerMove={handleTouchMove}
          onPointerUp={handleTouchEnd}
          onPointerCancel={handleTouchEnd}
          onKeyDown={(e) => {
            // Keyboard and screen-reader users cannot slide; Enter or Space confirms.
            if ((e.key === "Enter" || e.key === " ") && !confirmed) {
              e.preventDefault();
              setConfirmed(true);
              onConfirm();
            }
          }}
        >
          <ArrowRight className="size-5 text-primary" />
        </div>
      )}
    </div>
  );
}
