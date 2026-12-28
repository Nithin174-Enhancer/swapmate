"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { AlertCircle, Clock, Gift, Handshake, Loader2, Plus, Repeat2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getItemStatusMeta, getListingTypeMeta } from "@/lib/listing";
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
  const [offeredError, setOfferedError] = React.useState<string | null>(null);

  const form = useForm<SwapRequestInput>({
    resolver: zodResolver(swapRequestSchema),
    defaultValues: {
      item_id: item.id,
      offered_item_id: null,
      message: "",
    },
  });

  const offeredItemId = useWatch({
    control: form.control,
    name: "offered_item_id",
  });

  const isOwner = user?.id === item.owner_id;
  const isSwap = item.listing_type === "Swap";
  const isAvailable = item.status === "available";
  const typeMeta = getListingTypeMeta(item.listing_type);
  const statusMeta = getItemStatusMeta(item.status);
  const label = triggerLabel || typeMeta.action;

  const TriggerIcon =
    item.listing_type === "Give away"
      ? Gift
      : item.listing_type === "Lend"
      ? Handshake
      : Repeat2;

  const handleOpen = async () => {
    if (!user) {
      router.push(`/login?redirectTo=${encodeURIComponent(`/items/${item.id}`)}`);
      return;
    }
    setOfferedError(null);
    setOpen(true);

    if (isSwap) {
      setLoadingItems(true);
      try {
        const res = await fetch("/api/items", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const mine = (data.items as ItemWithOwner[]).filter(
            (i) => i.owner_id === user.id && i.id !== item.id && i.status === "available"
          );
          setMyItems(mine);
        } else {
          toast.error("Could not load your available items.");
        }
      } catch {
        toast.error("Could not load your available items.");
      } finally {
        setLoadingItems(false);
      }
    }
  };

  const onSubmit = async (values: SwapRequestInput) => {
    setOfferedError(null);
    if (isSwap && !values.offered_item_id) {
      setOfferedError("Select one of your available items to offer for this swap.");
      return;
    }

    try {
      const payload: SwapRequestInput = {
        ...values,
        offered_item_id: isSwap ? values.offered_item_id : null,
      };
      const res = await fetch("/api/swaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not send request.");
        if (res.status === 409) {
          router.refresh();
        }
        return;
      }
      toast.success("Request sent! Track it in Requests (expires in 1 hour).");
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

  const swapBlockedNoItems = isSwap && !loadingItems && myItems.length === 0;

  return (
    <>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerSize}
        className={triggerClassName}
        disabled={!isAvailable}
        onClick={handleOpen}
      >
        <TriggerIcon />
        {isAvailable ? label : statusMeta.label}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>
              Send a message to{" "}
              <span className="font-medium text-ink">{item.owner.full_name}</span> about{" "}
              &ldquo;{item.title}&rdquo;.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {isSwap && (
              <FormField
                id="offered-item"
                label="Item you're offering (required)"
                error={offeredError || undefined}
              >
                {swapBlockedNoItems ? (
                  <div className="space-y-2.5 rounded-md border border-warning/30 bg-warning-soft/60 p-3 text-xs text-ink">
                    <p className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      <span>
                        A Swap request requires offering one of your own available
                        listings. List an item first, then come back to propose a swap.
                      </span>
                    </p>
                    <Button asChild size="sm" variant="outline">
                      <Link href="/items/new">
                        <Plus />
                        List an item to offer
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <Select
                    value={offeredItemId || ""}
                    onValueChange={(val) => {
                      setOfferedError(null);
                      form.setValue("offered_item_id", val || null, {
                        shouldValidate: true,
                      });
                    }}
                  >
                    <SelectTrigger id="offered-item" aria-invalid={Boolean(offeredError)}>
                      <SelectValue
                        placeholder={
                          loadingItems
                            ? "Loading your available listings…"
                            : "Choose one of your available items"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {myItems.map((mine) => (
                        <SelectItem key={mine.id} value={mine.id}>
                          {mine.title} ({mine.condition})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>
            )}

            <FormField
              id="swap-message"
              label="Message"
              error={form.formState.errors.message?.message}
            >
              <Textarea
                id="swap-message"
                rows={4}
                aria-invalid={Boolean(form.formState.errors.message)}
                placeholder={
                  item.looking_for
                    ? `Hi ${item.owner.full_name.split(" ")[0]}, I'm interested! Regarding what you're looking for (${item.looking_for})…`
                    : `Hi ${item.owner.full_name.split(" ")[0]}, is this still available?`
                }
                {...form.register("message")}
              />
            </FormField>

            <p className="flex items-start gap-2 rounded-md bg-canvas px-3 py-2 text-xs text-ink-muted">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
              <span>
                {item.listing_type === "Lend"
                  ? "Requests expire 1 hour after creation unless both participants confirm handover. Once borrowed, the loan stays active until both confirm return."
                  : "Requests expire 1 hour after creation if handover isn't confirmed by both participants. Accepting does not reset the timer."}
              </span>
            </p>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  form.formState.isSubmitting ||
                  loadingItems ||
                  swapBlockedNoItems
                }
              >
                {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
                Send request
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
