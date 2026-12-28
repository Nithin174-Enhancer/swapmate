"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function OwnerActions({ itemId, title }: { itemId: string; title: string }) {
  const router = useRouter();

  const handleDelete = async () => {
    try {
      const res = await fetch(`/api/items/${itemId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to delete listing.");
        return false;
      }
      toast.success("Listing deleted.");
      router.push("/listings");
      router.refresh();
    } catch {
      toast.error("Something went wrong.");
      return false;
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button asChild variant="outline" size="sm">
        <Link href={`/items/${itemId}/edit`}>
          <Pencil />
          Edit listing
        </Link>
      </Button>

      <ConfirmDialog
        trigger={
          <Button variant="destructive-outline" size="sm">
            <Trash2 />
            Delete
          </Button>
        }
        title="Delete listing?"
        description={
          <>
            This will permanently remove &ldquo;{title}&rdquo; and any associated swap
            requests. This action cannot be undone.
          </>
        }
        confirmLabel="Delete listing"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
