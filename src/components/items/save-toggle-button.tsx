"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SaveToggleButton({
  itemId,
  size = "default",
  className,
}: {
  itemId: string;
  size?: "default" | "sm" | "lg";
  className?: string;
}) {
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
        toast.success(data.saved ? "Saved to your list" : "Removed from saved");
      } else {
        toast.error("Could not update saved state.");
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
      size={size}
      onClick={toggle}
      disabled={loading}
      aria-label={isSaved ? "Remove from saved items" : "Save item"}
      aria-pressed={isSaved}
      className={cn(isSaved && "border-danger/30 bg-danger-soft/50 text-danger", className)}
    >
      <Heart className={cn(isSaved && "fill-danger text-danger")} />
      <span>{isSaved ? "Saved" : "Save"}</span>
    </Button>
  );
}
