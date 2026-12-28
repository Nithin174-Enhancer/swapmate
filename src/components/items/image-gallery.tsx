"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FALLBACK_ITEM_IMAGE } from "@/lib/listing";
import { cn } from "@/lib/utils";

interface ImageGalleryProps {
  images: string[];
  title: string;
}

export function ImageGallery({ images, title }: ImageGalleryProps) {
  const safeImages = images.length > 0 ? images : [FALLBACK_ITEM_IMAGE];
  const [activeIndex, setActiveIndex] = React.useState(0);
  const current = safeImages[activeIndex] || safeImages[0];
  const hasMultiple = safeImages.length > 1;

  const goPrev = () =>
    setActiveIndex((i) => (i - 1 + safeImages.length) % safeImages.length);
  const goNext = () => setActiveIndex((i) => (i + 1) % safeImages.length);

  return (
    <div className="space-y-3">
      <div className="group relative overflow-hidden rounded-lg border border-line bg-surface-sunken">
        <div className="aspect-[4/3] w-full">
          <img
            src={current}
            alt={`${title} — photo ${activeIndex + 1} of ${safeImages.length}`}
            className="h-full w-full object-cover"
          />
        </div>

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/95 text-ink shadow-card transition-opacity hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/95 text-ink shadow-card transition-opacity hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-3 right-3 rounded-[4px] bg-[#17232b]/75 px-2 py-0.5 text-xs font-medium tabular-nums text-white">
              {activeIndex + 1} / {safeImages.length}
            </span>
          </>
        )}
      </div>

      {hasMultiple && (
        <div className="grid grid-cols-5 gap-2.5">
          {safeImages.map((src, index) => {
            const active = activeIndex === index;
            return (
              <button
                key={`${src}-${index}`}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`View photo ${index + 1}`}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "cursor-pointer overflow-hidden rounded-md border-2 bg-surface-sunken transition-[border-color,opacity] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary",
                  active
                    ? "border-brand opacity-100"
                    : "border-transparent opacity-65 hover:opacity-100"
                )}
              >
                <div className="aspect-[4/3] w-full">
                  <img
                    src={src}
                    alt={`${title} thumbnail ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
