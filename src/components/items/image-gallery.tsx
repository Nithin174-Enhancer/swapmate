"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface ImageGalleryProps {
  images: string[];
  title: string;
}

export function ImageGallery({ images, title }: ImageGalleryProps) {
  const safeImages = images.length > 0 ? images : ["/seed/espresso.svg"];
  const [activeIndex, setActiveIndex] = React.useState(0);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-stone-100 dark:border-stone-800 dark:bg-stone-900">
        <div className="aspect-[4/3] w-full">
          <img
            src={safeImages[activeIndex] || safeImages[0]}
            alt={`${title} — photo ${activeIndex + 1}`}
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      {safeImages.length > 1 && (
        <div className="grid grid-cols-5 gap-3">
          {safeImages.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`View image ${index + 1}`}
              className={cn(
                "overflow-hidden rounded-xl border-2 bg-stone-100 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:bg-stone-900",
                activeIndex === index
                  ? "border-[#0D9488] shadow-xs"
                  : "border-transparent opacity-75 hover:opacity-100"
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
          ))}
        </div>
      )}
    </div>
  );
}
