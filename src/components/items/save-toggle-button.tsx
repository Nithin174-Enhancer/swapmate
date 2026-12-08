"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SaveToggleButton({ itemId }: { itemId: string }) {
  const { user, savedIds, setSavedIds } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  const isSaved = savedIds.includes(itemId);

  const toggle = async () => {
    if (!user) {
      router.push(`/login?redirectTo=${encodeURIComponent(`/items/${itemId}`)}`);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/items/${itemId}/save`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setSavedIds((prev) =>
          data.saved
            ? Array.from(new Set([...prev, itemId]))
            : prev.filter((id) => id !== itemId)
        );
        toast.success(data.saved ? "Saved to dashboard" : "Removed from saved");
      }
    } catch {
      toast.error("Could not update saved state.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={toggle}
      disabled={loading}
      aria-label={isSaved ? "Unsave item" : "Save item"}
      className="gap-2"
    >
      <Heart
        className={cn(
          "h-4 w-4 transition-colors",
          isSaved && "fill-rose-500 text-rose-500"
        )}
      />
      <span>{isSaved ? "Saved" : "Save"}</span>
    </Button>
  );
}
