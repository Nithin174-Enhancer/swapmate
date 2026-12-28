"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import {
  Gift,
  Handshake,
  ImagePlus,
  Loader2,
  Repeat2,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, CONDITIONS, LISTING_TYPES } from "@/lib/constants";
import { getListingTypeMeta } from "@/lib/listing";
import { cn } from "@/lib/utils";
import { itemSchema, type ItemInput } from "@/lib/validations";
import type { ItemWithOwner } from "@/types/database";

interface ItemFormProps {
  mode: "create" | "edit";
  initialItem?: ItemWithOwner;
  defaultLocation?: string;
}

const TYPE_ICONS = {
  Swap: Repeat2,
  "Give away": Gift,
  Lend: Handshake,
};

export function ItemForm({ mode, initialItem, defaultLocation = "" }: ItemFormProps) {
  const router = useRouter();
  const [dragging, setDragging] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const form = useForm<ItemInput>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      title: initialItem?.title || "",
      description: initialItem?.description || "",
      category: (initialItem?.category as ItemInput["category"]) || CATEGORIES[0],
      condition: initialItem?.condition || "Like New",
      listing_type: initialItem?.listing_type || "Swap",
      looking_for: initialItem?.looking_for || "",
      location: initialItem?.location || defaultLocation,
      images: initialItem?.images || [],
    },
  });

  const images = useWatch({ control: form.control, name: "images" }) ?? [];
  const listingType = useWatch({ control: form.control, name: "listing_type" });
  const category = useWatch({ control: form.control, name: "category" });
  const condition = useWatch({ control: form.control, name: "condition" });

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const current = form.getValues("images");
    const remaining = 5 - current.length;
    if (remaining <= 0) {
      toast.error("You can upload up to 5 images.");
      return;
    }

    const selected = Array.from(files).slice(0, remaining);
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of selected) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || `Failed to upload ${file.name}`);
          continue;
        }
        uploadedUrls.push(data.url);
      }

      if (uploadedUrls.length > 0) {
        form.setValue("images", [...current, ...uploadedUrls], {
          shouldValidate: true,
        });
        toast.success(
          uploadedUrls.length === 1
            ? "Photo uploaded"
            : `${uploadedUrls.length} photos uploaded`
        );
      }
    } catch {
      toast.error("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (index: number) => {
    const next = form.getValues("images").filter((_, i) => i !== index);
    form.setValue("images", next, { shouldValidate: true });
  };

  const onSubmit = async (values: ItemInput) => {
    try {
      const url = mode === "create" ? "/api/items" : `/api/items/${initialItem!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save listing.");
        return;
      }

      toast.success(mode === "create" ? "Your listing is live!" : "Listing updated.");
      router.push(`/items/${data.item.id}`);
      router.refresh();
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
      {/* Section 1: Photos */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Photos <span className="font-normal text-ink-muted">({images.length}/5)</span>
            </h2>
            <p className="text-xs text-ink-muted">
              The first photo is used as the cover image. PNG, JPG, or WebP up to 5 MB.
            </p>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          aria-label="Upload item photos"
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary",
            dragging
              ? "border-brand bg-brand-soft/60"
              : "border-line-strong bg-canvas hover:border-brand-secondary hover:bg-brand-soft/30"
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            multiple
            className="sr-only"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
          {uploading ? (
            <Loader2 className="h-7 w-7 animate-spin text-brand" />
          ) : (
            <UploadCloud className="h-7 w-7 text-brand" aria-hidden="true" />
          )}
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-ink">
              {uploading ? "Uploading photos…" : "Drop photos here, or click to browse"}
            </p>
            <p className="text-xs text-ink-muted">
              Clear, well-lit photos get faster responses.
            </p>
          </div>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {images.map((src, idx) => (
              <div
                key={`${src}-${idx}`}
                className="group relative aspect-[4/3] overflow-hidden rounded-md border border-line bg-surface-sunken"
              >
                <img
                  src={src}
                  alt={`Uploaded preview ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                {idx === 0 && (
                  <span className="absolute bottom-1.5 left-1.5 rounded-[4px] bg-[#17232b]/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Cover
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeImage(idx);
                  }}
                  aria-label={`Remove photo ${idx + 1}`}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-line bg-surface/95 text-danger shadow-card transition-colors hover:bg-danger-soft"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {images.length < 5 && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-line-strong text-xs font-medium text-ink-muted transition-colors hover:border-brand hover:bg-brand-soft/40 hover:text-brand"
              >
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
                Add photo
              </button>
            )}
          </div>
        )}

        {form.formState.errors.images && (
          <p role="alert" className="text-xs font-medium text-danger">
            {form.formState.errors.images.message}
          </p>
        )}
      </section>

      {/* Section 2: Listing type */}
      <section className="space-y-3 border-t border-line pt-7">
        <div>
          <h2 className="text-sm font-semibold text-ink">How do you want to share this?</h2>
          <p className="text-xs text-ink-muted">Choose whether you want to trade, gift, or lend it.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {LISTING_TYPES.map((type) => {
            const meta = getListingTypeMeta(type);
            const Icon = TYPE_ICONS[type as keyof typeof TYPE_ICONS] ?? Repeat2;
            const selected = listingType === type;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  form.setValue("listing_type", type, { shouldValidate: true })
                }
                className={cn(
                  "flex cursor-pointer flex-col items-start gap-2 rounded-lg border p-4 text-left transition-[border-color,background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary",
                  selected
                    ? "border-brand bg-brand-soft/60 shadow-card"
                    : "border-line bg-surface hover:border-line-strong hover:bg-surface-sunken/50"
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-md",
                    selected ? "bg-brand text-brand-contrast" : "bg-surface-sunken text-ink-muted"
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className={cn("text-sm font-semibold", selected ? "text-brand" : "text-ink")}>
                    {meta.label}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">{meta.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Details */}
      <section className="grid gap-5 border-t border-line pt-7 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField
            id="title"
            label="Title"
            error={form.formState.errors.title?.message}
          >
            <Input
              id="title"
              aria-invalid={Boolean(form.formState.errors.title)}
              placeholder="e.g., TI-84 Plus Graphing Calculator"
              {...form.register("title")}
            />
          </FormField>
        </div>

        <FormField
          id="category"
          label="Category"
          error={form.formState.errors.category?.message}
        >
          <Select
            value={category}
            onValueChange={(val) =>
              form.setValue("category", val as ItemInput["category"], {
                shouldValidate: true,
              })
            }
          >
            <SelectTrigger id="category">
              <SelectValue placeholder="Choose a category" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField
          id="condition"
          label="Condition"
          error={form.formState.errors.condition?.message}
        >
          <Select
            value={condition}
            onValueChange={(val) =>
              form.setValue("condition", val as ItemInput["condition"], {
                shouldValidate: true,
              })
            }
          >
            <SelectTrigger id="condition">
              <SelectValue placeholder="Choose condition" />
            </SelectTrigger>
            <SelectContent>
              {CONDITIONS.map((cond) => (
                <SelectItem key={cond} value={cond}>
                  {cond}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <div className="sm:col-span-2">
          <FormField
            id="description"
            label="Description"
            hint="Mention condition details, included accessories, or pickup preferences."
            error={form.formState.errors.description?.message}
          >
            <Textarea
              id="description"
              rows={5}
              aria-invalid={Boolean(form.formState.errors.description)}
              placeholder="Describe the item, how long you've used it, and anything a student should know…"
              {...form.register("description")}
            />
          </FormField>
        </div>

        <FormField
          id="looking_for"
          label="Looking for"
          optional
          error={form.formState.errors.looking_for?.message}
        >
          <Input
            id="looking_for"
            placeholder="e.g., Desk lamp, lab coat, or open to offers"
            {...form.register("looking_for")}
          />
        </FormField>

        <FormField
          id="location"
          label="Pickup location"
          error={form.formState.errors.location?.message}
        >
          <Input
            id="location"
            aria-invalid={Boolean(form.formState.errors.location)}
            placeholder="e.g., Main Library, North Hostel, Portland OR"
            {...form.register("location")}
          />
        </FormField>
      </section>

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-end">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button
          type="submit"
          size="lg"
          disabled={form.formState.isSubmitting || uploading}
        >
          {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
          {mode === "create" ? "Publish listing" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
