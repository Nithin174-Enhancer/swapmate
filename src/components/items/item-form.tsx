"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { ImagePlus, Loader2, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, CONDITIONS, LISTING_TYPES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { itemSchema, type ItemInput } from "@/lib/validations";
import type { ItemWithOwner } from "@/types/database";

interface ItemFormProps {
  mode: "create" | "edit";
  initialItem?: ItemWithOwner;
  defaultLocation?: string;
}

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

  const images = form.watch("images");
  const listingType = form.watch("listing_type");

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
            ? "Image uploaded"
            : `${uploadedUrls.length} images uploaded`
        );
      }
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
      const url =
        mode === "create" ? "/api/items" : `/api/items/${initialItem!.id}`;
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

      toast.success(
        mode === "create"
          ? "Your item is live!"
          : "Listing updated successfully."
      );
      router.push(`/items/${data.item.id}`);
      router.refresh();
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Photos ({images.length}/5)</Label>
          <span className="text-xs text-stone-500">PNG, JPG, WebP up to 5 MB</span>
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
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]",
            dragging
              ? "border-[#0D9488] bg-teal-50/50 dark:bg-teal-950/20"
              : "border-stone-200 bg-stone-50/70 hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900/50"
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            multiple
            className="sr-only"
            onChange={(e) => void handleFiles(e.target.files)}
          />
          {uploading ? (
            <Loader2 className="h-8 w-8 animate-spin text-[#0D9488]" />
          ) : (
            <UploadCloud className="h-8 w-8 text-[#0D9488]" />
          )}
          <div className="space-y-1">
            <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
              {uploading ? "Uploading images..." : "Drag & drop photos here, or click to browse"}
            </p>
            <p className="text-xs text-stone-500">
              Add up to 5 clear photos. The first photo will be your cover image.
            </p>
          </div>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {images.map((src, idx) => (
              <div
                key={`${src}-${idx}`}
                className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-900"
              >
                <img
                  src={src}
                  alt={`Uploaded preview ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                {idx === 0 && (
                  <span className="absolute bottom-1.5 left-1.5 rounded-md bg-stone-900/80 px-1.5 py-0.5 text-[10px] font-medium text-white">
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
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/90 text-rose-600 shadow-xs transition-opacity hover:bg-white dark:bg-stone-900/90"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {images.length < 5 && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-stone-300 text-xs font-medium text-stone-500 transition-colors hover:border-[#0D9488] hover:text-[#0D9488] dark:border-stone-700"
              >
                <ImagePlus className="h-5 w-5" />
                Add photo
              </button>
            )}
          </div>
        )}

        {form.formState.errors.images && (
          <p className="text-xs text-rose-600">{form.formState.errors.images.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label>Listing type</Label>
        <div className="grid grid-cols-3 gap-3">
          {LISTING_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() =>
                form.setValue("listing_type", type, { shouldValidate: true })
              }
              className={cn(
                "cursor-pointer rounded-xl border px-4 py-3 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]",
                listingType === type
                  ? "border-[#0D9488] bg-teal-50 text-teal-900 shadow-2xs dark:bg-teal-950/60 dark:text-teal-200"
                  : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-300"
              )}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            placeholder="e.g., Breville Bambino Espresso Machine"
            {...form.register("title")}
          />
          {form.formState.errors.title && (
            <p className="text-xs text-rose-600">{form.formState.errors.title.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <Select
            value={form.watch("category")}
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
          {form.formState.errors.category && (
            <p className="text-xs text-rose-600">
              {form.formState.errors.category.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="condition">Condition</Label>
          <Select
            value={form.watch("condition")}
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
          {form.formState.errors.condition && (
            <p className="text-xs text-rose-600">
              {form.formState.errors.condition.message}
            </p>
          )}
        </div>

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            rows={4}
            placeholder="Describe its condition, dimensions, included accessories, and why you're passing it on..."
            {...form.register("description")}
          />
          {form.formState.errors.description && (
            <p className="text-xs text-rose-600">
              {form.formState.errors.description.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="looking_for">Looking for (optional)</Label>
          <Input
            id="looking_for"
            placeholder="e.g., Pour-over kettle, plants, or open to offers"
            {...form.register("looking_for")}
          />
          {form.formState.errors.looking_for && (
            <p className="text-xs text-rose-600">
              {form.formState.errors.looking_for.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="location">Location</Label>
          <Input
            id="location"
            placeholder="e.g., Portland, OR"
            {...form.register("location")}
          />
          {form.formState.errors.location && (
            <p className="text-xs text-rose-600">
              {form.formState.errors.location.message}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-stone-200 pt-6 dark:border-stone-800">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button
          type="submit"
          size="lg"
          disabled={form.formState.isSubmitting || uploading}
        >
          {form.formState.isSubmitting && (
            <Loader2 className="h-4 w-4 animate-spin" />
          )}
          {mode === "create" ? "Publish listing" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
