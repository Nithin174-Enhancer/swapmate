import type { ItemStatus, ListingType, SwapRequestStatus } from "@/types/database";

/**
 * Presentation helpers for listing types, item availability and request status.
 * Pure UI mapping — no data access or business rules live here.
 */

export type ListingBadgeVariant = "swap" | "give" | "lend";

export const LISTING_TYPE_META: Record<
  ListingType,
  {
    label: string;
    badge: ListingBadgeVariant;
    action: string;
    shortAction: string;
    description: string;
  }
> = {
  Swap: {
    label: "Swap",
    badge: "swap",
    action: "Request swap",
    shortAction: "Swap",
    description: "Trade it for one of your items",
  },
  "Give away": {
    label: "Give Away",
    badge: "give",
    action: "Request item",
    shortAction: "Claim",
    description: "Free for anyone who needs it",
  },
  Lend: {
    label: "Lend",
    badge: "lend",
    action: "Request to borrow",
    shortAction: "Borrow",
    description: "Borrow it and return it later",
  },
};

export function getListingTypeMeta(type: ListingType | string) {
  return LISTING_TYPE_META[type as ListingType] ?? LISTING_TYPE_META.Swap;
}

export const ITEM_STATUS_META: Record<
  ItemStatus,
  {
    label: string;
    dot: string;
    text: string;
    badge: "success" | "warning" | "secondary" | "lend";
  }
> = {
  available: {
    label: "Available",
    dot: "bg-success",
    text: "text-success",
    badge: "success",
  },
  pending: {
    label: "Reserved",
    dot: "bg-warning",
    text: "text-warning",
    badge: "warning",
  },
  swapped: {
    label: "Swapped",
    dot: "bg-ink-subtle",
    text: "text-ink-muted",
    badge: "secondary",
  },
  given: {
    label: "Given Away",
    dot: "bg-ink-subtle",
    text: "text-ink-muted",
    badge: "secondary",
  },
  borrowed: {
    label: "Borrowed",
    dot: "bg-type-lend",
    text: "text-type-lend",
    badge: "lend",
  },
  unavailable: {
    label: "Unavailable",
    dot: "bg-ink-subtle",
    text: "text-ink-muted",
    badge: "secondary",
  },
};

export function getItemStatusMeta(status: ItemStatus | string) {
  return ITEM_STATUS_META[status as ItemStatus] ?? ITEM_STATUS_META.available;
}

export const REQUEST_STATUS_META: Record<
  SwapRequestStatus,
  {
    label: string;
    badge: "warning" | "default" | "lend" | "success" | "destructive" | "secondary";
    description: string;
  }
> = {
  pending: {
    label: "Awaiting response",
    badge: "warning",
    description: "Waiting for the owner to accept or decline before the 1-hour expiry.",
  },
  accepted: {
    label: "Accepted",
    badge: "default",
    description: "Both participants must confirm the handover before the 1-hour deadline.",
  },
  borrowed: {
    label: "Borrowed",
    badge: "lend",
    description: "Active loan — both participants must confirm return to make the item available again.",
  },
  completed: {
    label: "Completed",
    badge: "success",
    description: "Both participants confirmed and this transaction is complete.",
  },
  declined: {
    label: "Declined",
    badge: "destructive",
    description: "The owner declined this request.",
  },
  cancelled: {
    label: "Cancelled",
    badge: "secondary",
    description: "This request was cancelled or expired.",
  },
};

export function getRequestStatusMeta(status: SwapRequestStatus | string) {
  return REQUEST_STATUS_META[status as SwapRequestStatus] ?? REQUEST_STATUS_META.pending;
}

export const FALLBACK_ITEM_IMAGE = "/seed/espresso.svg";
