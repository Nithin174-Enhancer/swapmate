"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2, Repeat2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { swapRequestSchema, type SwapRequestInput } from "@/lib/validations";
import type { ItemWithOwner } from "@/types/database";

interface SwapRequestDialogProps {
  item: ItemWithOwner;
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "secondary";
  triggerSize?: "default" | "sm" | "lg";
  triggerClassName?: string;
}

export function SwapRequestDialog({
  item,
  triggerLabel,
  triggerVariant = "default",
  triggerSize = "default",
  triggerClassName,
}: SwapRequestDialogProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [myItems, setMyItems] = React.useState<ItemWithOwner[]>([]);
  const [loadingItems, setLoadingItems] = React.useState(false);

  const form = useForm<SwapRequestInput>({
    resolver: zodResolver(swapRequestSchema),
    defaultValues: {
      item_id: item.id,
      offered_item_id: null,
      message: "",
    },
  });

  const isOwner = user?.id === item.owner_id;
  const label =
    triggerLabel ||
    (item.listing_type === "Give away"
      ? "Claim item"
      : item.listing_type === "Lend"
      ? "Request to borrow"
      : "Request swap");

  const handleOpen = async () => {
    if (!user) {
      router.push(`/login?redirectTo=${encodeURIComponent(`/items/${item.id}`)}`);
      return;
    }
    setOpen(true);

    if (item.listing_type === "Swap") {
      setLoadingItems(true);
      try {
        const res = await fetch("/api/items");
        if (res.ok) {
          const data = await res.json();
          const mine = (data.items as ItemWithOwner[]).filter(
            (i) => i.owner_id === user.id && i.id !== item.id && i.status === "available"
          );
          setMyItems(mine);
        }
      } finally {
        setLoadingItems(false);
      }
    }
  };

  const onSubmit = async (values: SwapRequestInput) => {
    try {
      const res = await fetch("/api/swaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not send request.");
        return;
      }
      toast.success("Request sent! You can track it in your dashboard.");
      form.reset({ item_id: item.id, offered_item_id: null, message: "" });
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  };

  if (isOwner) {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        className={triggerClassName}
        disabled={item.status === "swapped"}
        onClick={handleOpen}
      >
        <Repeat2 className="h-4 w-4" />
        {item.status === "swapped" ? "Already swapped" : label}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>
              Send a message to {item.owner.full_name} about &ldquo;{item.title}&rdquo;.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-1">
            {item.listing_type === "Swap" && (
              <div className="space-y-2">
                <Label htmlFor="offered-item">Offer one of your items (optional)</Label>
                <Select
                  value={form.watch("offered_item_id") || "none"}
                  onValueChange={(val) =>
                    form.setValue("offered_item_id", val === "none" ? null : val)
                  }
                >
                  <SelectTrigger id="offered-item">
                    <SelectValue
                      placeholder={
                        loadingItems ? "Loading your items..." : "Select an item to offer"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No specific item yet — discuss in message</SelectItem>
                    {myItems.map((mine) => (
                      <SelectItem key={mine.id} value={mine.id}>
                        {mine.title} ({mine.condition})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="swap-message">Message</Label>
              <Textarea
                id="swap-message"
                rows={4}
                placeholder={
                  item.looking_for
                    ? `Hi ${item.owner.full_name.split(" ")[0]}, I'd love to swap for this! Looking at your note (${item.looking_for})...`
                    : `Hi ${item.owner.full_name.split(" ")[0]}, is this still available?`
                }
                {...form.register("message")}
              />
              {form.formState.errors.message && (
                <p className="text-xs text-rose-600">
                  {form.formState.errors.message.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Send request
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
