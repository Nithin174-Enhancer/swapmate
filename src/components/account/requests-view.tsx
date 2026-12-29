"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Inbox,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FALLBACK_ITEM_IMAGE,
  getListingTypeMeta,
  getRequestStatusMeta,
} from "@/lib/listing";
import { formatRelativeDate, getInitials } from "@/lib/utils";
import type { SwapAction, SwapRequest, SwapRequestWithDetails } from "@/types/database";

interface RequestsViewProps {
  initialIncoming: SwapRequestWithDetails[];
  initialOutgoing: SwapRequestWithDetails[];
  defaultTab?: "incoming" | "outgoing";
}

function formatTimeRemaining(ms: number): string {
  if (ms <= 0) return "Expired";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remMins = minutes % 60;
    return remMins > 0 ? `${hours}h ${remMins}m left` : `${hours}h left`;
  }
  if (minutes >= 1) return `${minutes}m left`;
  return "<1m left";
}

function ExpiryBadge({
  req,
  nowMs,
}: {
  req: SwapRequestWithDetails;
  nowMs: number | null;
}) {
  if (req.status === "borrowed") {
    return (
      <Badge variant="lend">
        <Clock className="h-3 w-3" aria-hidden="true" />
        Active loan · no expiry
      </Badge>
    );
  }

  if (req.status === "cancelled" && req.expired_at) {
    return (
      <Badge variant="secondary">
        <Clock className="h-3 w-3" aria-hidden="true" />
        Expired after 1h
      </Badge>
    );
  }

  if (req.status !== "pending" && req.status !== "accepted") {
    return null;
  }

  if (nowMs === null || !req.expires_at) {
    return null;
  }

  const remainingMs = new Date(req.expires_at).getTime() - nowMs;
  if (remainingMs <= 0) {
    return (
      <Badge variant="destructive">
        <Clock className="h-3 w-3" aria-hidden="true" />
        Expired
      </Badge>
    );
  }

  const urgent = remainingMs <= 15 * 60 * 1000;
  return (
    <Badge variant={urgent ? "warning" : "outline"}>
      <Clock className="h-3 w-3" aria-hidden="true" />
      {formatTimeRemaining(remainingMs)}
    </Badge>
  );
}

function ConfirmationChecklist({
  heading,
  firstLabel,
  firstConfirmedAt,
  secondLabel,
  secondConfirmedAt,
}: {
  heading: string;
  firstLabel: string;
  firstConfirmedAt: string | null;
  secondLabel: string;
  secondConfirmedAt: string | null;
}) {
  return (
    <div className="rounded-md border border-line bg-canvas px-3.5 py-2.5 text-xs">
      <p className="font-semibold text-ink">{heading}</p>
      <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          {firstConfirmedAt ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          ) : (
            <Clock className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
          )}
          <span>
            {firstLabel}:{" "}
            <strong className={firstConfirmedAt ? "text-success" : "text-ink"}>
              {firstConfirmedAt ? "Confirmed" : "Waiting"}
            </strong>
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-ink-muted">
          {secondConfirmedAt ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
          ) : (
            <Clock className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
          )}
          <span>
            {secondLabel}:{" "}
            <strong className={secondConfirmedAt ? "text-success" : "text-ink"}>
              {secondConfirmedAt ? "Confirmed" : "Waiting"}
            </strong>
          </span>
        </span>
      </div>
    </div>
  );
}

function getActionSuccessMessage(action: SwapAction, updated: SwapRequest): string {
  if (updated.status === "cancelled" && updated.expired_at) {
    return "This request expired after 1 hour and was automatically cancelled.";
  }
  if (action === "accept") return "Request accepted! Confirm handover within the original 1-hour window.";
  if (action === "decline") return "Request declined.";
  if (action === "cancel") return "Request cancelled.";
  if (action === "confirm_handover") {
    if (updated.status === "borrowed") {
      return "Both handovers confirmed — item is now borrowed until return is confirmed.";
    }
    if (updated.status === "completed") {
      return "Both handovers confirmed — transaction completed!";
    }
    return "Handover confirmed. Waiting for the other participant to confirm.";
  }
  if (action === "confirm_return") {
    if (updated.status === "completed") {
      return "Both returns confirmed — loan completed and item is available again!";
    }
    return "Return confirmed. Waiting for the other participant to confirm.";
  }
  return "Request updated.";
}

export function RequestsView({
  initialIncoming,
  initialOutgoing,
  defaultTab = "incoming",
}: RequestsViewProps) {
  const router = useRouter();
  const [incoming, setIncoming] = React.useState(initialIncoming);
  const [outgoing, setOutgoing] = React.useState(initialOutgoing);
  const [prevInitialIncoming, setPrevInitialIncoming] = React.useState(initialIncoming);
  const [prevInitialOutgoing, setPrevInitialOutgoing] = React.useState(initialOutgoing);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  if (initialIncoming !== prevInitialIncoming) {
    setPrevInitialIncoming(initialIncoming);
    setIncoming(initialIncoming);
  }
  if (initialOutgoing !== prevInitialOutgoing) {
    setPrevInitialOutgoing(initialOutgoing);
    setOutgoing(initialOutgoing);
  }

  React.useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const initialTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, []);

  const handleAction = async (
    requestId: string,
    action: SwapAction,
    direction: "incoming" | "outgoing"
  ) => {
    setBusyId(requestId);
    try {
      const res = await fetch(`/api/swaps/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update request.");
        if (res.status === 409) {
          router.refresh();
        }
        return false;
      }

      const updated = data.swapRequest as SwapRequest;
      const mergeRow = (prev: SwapRequestWithDetails[]) =>
        prev.map((r) => (r.id === requestId ? { ...r, ...updated } : r));

      if (direction === "incoming") setIncoming(mergeRow);
      else setOutgoing(mergeRow);

      toast.success(getActionSuccessMessage(action, updated));
      router.refresh();
      return true;
    } catch {
      toast.error("Something went wrong. Please try again.");
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const pendingIncoming = incoming.filter((r) => r.status === "pending").length;
  const activeOutgoing = outgoing.filter(
    (r) => r.status === "pending" || r.status === "accepted" || r.status === "borrowed"
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Requests"
        description="Respond to incoming offers, confirm physical handovers within 1 hour, and track borrowed returns."
        actions={
          <Button variant="outline" size="sm" onClick={() => router.refresh()}>
            <RefreshCw />
            Refresh
          </Button>
        }
      />

      {/* Workflow guide */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
        <span className="font-semibold text-ink">Workflow:</span>
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <Badge variant="warning">Pending</Badge>
          <ArrowRight className="h-3 w-3 text-ink-subtle" />
          <Badge variant="default">Accepted</Badge>
          <ArrowRight className="h-3 w-3 text-ink-subtle" />
          <Badge variant="lend">Borrowed (Lend)</Badge>
          <ArrowRight className="h-3 w-3 text-ink-subtle" />
          <Badge variant="success">Completed</Badge>
        </span>
        <span className="text-ink-subtle">·</span>
        <span>
          Acceptance does not reset the 1-hour expiry. Both participants must confirm
          handover (and return for Lend).
        </span>
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value="incoming">
            <Inbox />
            Incoming
            <span className="rounded-full bg-surface-sunken px-2 py-0.5 text-xs tabular-nums text-ink-muted">
              {incoming.length}
            </span>
            {pendingIncoming > 0 && (
              <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-semibold text-warning">
                {pendingIncoming} new
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="outgoing">
            <Send />
            Outgoing
            <span className="rounded-full bg-surface-sunken px-2 py-0.5 text-xs tabular-nums text-ink-muted">
              {outgoing.length}
            </span>
            {activeOutgoing > 0 && (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
                {activeOutgoing} active
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="incoming">
          {incoming.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No incoming requests yet"
              description="When someone wants to swap, borrow, or claim one of your listings, their request will appear here."
              action={
                <Button asChild variant="outline">
                  <Link href="/listings">View my listings</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {incoming.map((req) => {
                const statusMeta = getRequestStatusMeta(req.status);
                const typeMeta = getListingTypeMeta(req.request_type || req.item.listing_type);
                const isBusy = busyId === req.id;
                const ownerHandoverDone = Boolean(req.owner_handover_confirmed_at);
                const ownerReturnDone = Boolean(req.owner_return_confirmed_at);
                const isExpiredNow =
                  nowMs !== null &&
                  req.expires_at !== null &&
                  (req.status === "pending" || req.status === "accepted") &&
                  new Date(req.expires_at).getTime() <= nowMs;

                return (
                  <Card key={req.id} className="overflow-hidden p-5">
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 flex-1 gap-4">
                        <Link
                          href={`/items/${req.item.id}`}
                          className="hidden h-20 w-24 shrink-0 overflow-hidden rounded-md border border-line bg-surface-sunken sm:block"
                        >
                          <img
                            src={req.item.images?.[0] || FALLBACK_ITEM_IMAGE}
                            alt={req.item.title}
                            className="h-full w-full object-cover"
                          />
                        </Link>

                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={statusMeta.badge}>{statusMeta.label}</Badge>
                            <Badge variant={typeMeta.badge}>{typeMeta.label}</Badge>
                            <ExpiryBadge req={req} nowMs={nowMs} />
                            <span className="text-xs text-ink-subtle">
                              {formatRelativeDate(req.created_at)}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-7 w-7">
                              <AvatarImage
                                src={req.requester.avatar_url || undefined}
                                alt={req.requester.full_name}
                              />
                              <AvatarFallback className="text-[10px]">
                                {getInitials(req.requester.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="text-sm text-ink">
                                <span className="font-semibold">{req.requester.full_name}</span>{" "}
                                <span className="text-ink-muted">requested</span>{" "}
                                <Link
                                  href={`/items/${req.item.id}`}
                                  className="font-semibold text-brand hover:underline"
                                >
                                  {req.item.title}
                                </Link>
                              </p>
                              {req.requester.location && (
                                <p className="inline-flex items-center gap-1 text-xs text-ink-muted">
                                  <MapPin className="h-3 w-3 text-ink-subtle" aria-hidden="true" />
                                  {req.requester.location}
                                </p>
                              )}
                            </div>
                          </div>

                          {req.offered_item && (
                            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-line bg-canvas px-3 py-1.5 text-xs text-ink-muted">
                              <span>Offering in exchange:</span>
                              <Link
                                href={`/items/${req.offered_item.id}`}
                                className="font-semibold text-brand hover:underline"
                              >
                                {req.offered_item.title}
                              </Link>
                              <span>({req.offered_item.condition})</span>
                            </div>
                          )}

                          <p className="rounded-md bg-surface-sunken px-3.5 py-2.5 text-sm leading-relaxed text-ink">
                            &ldquo;{req.message}&rdquo;
                          </p>

                          {req.status === "accepted" && (
                            <ConfirmationChecklist
                              heading="Handover confirmations (both required)"
                              firstLabel="You (owner)"
                              firstConfirmedAt={req.owner_handover_confirmed_at}
                              secondLabel="Requester"
                              secondConfirmedAt={req.requester_handover_confirmed_at}
                            />
                          )}

                          {req.status === "borrowed" && (
                            <ConfirmationChecklist
                              heading="Return confirmations (both required)"
                              firstLabel="You (owner)"
                              firstConfirmedAt={req.owner_return_confirmed_at}
                              secondLabel="Borrower"
                              secondConfirmedAt={req.requester_return_confirmed_at}
                            />
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:w-44 sm:shrink-0 sm:flex-col sm:items-stretch">
                        {req.status === "pending" && !isExpiredNow && (
                          <>
                            <Button
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleAction(req.id, "accept", "incoming")}
                            >
                              {isBusy ? <Loader2 className="animate-spin" /> : <Check />}
                              Accept
                            </Button>
                            <ConfirmDialog
                              trigger={
                                <Button size="sm" variant="outline" disabled={isBusy}>
                                  <X />
                                  Decline
                                </Button>
                              }
                              title="Decline this request?"
                              description={
                                <>
                                  Let {req.requester.full_name} know you&apos;re declining their
                                  request for &ldquo;{req.item.title}&rdquo;.
                                </>
                              }
                              confirmLabel="Decline request"
                              destructive
                              onConfirm={() => handleAction(req.id, "decline", "incoming")}
                            />
                          </>
                        )}

                        {req.status === "accepted" && !isExpiredNow && (
                          <>
                            {ownerHandoverDone ? (
                              <Button size="sm" variant="outline" disabled>
                                <CheckCircle2 className="text-success" />
                                Handover confirmed
                              </Button>
                            ) : (
                              <ConfirmDialog
                                trigger={
                                  <Button size="sm" disabled={isBusy}>
                                    <CheckCircle2 />
                                    Confirm handover
                                  </Button>
                                }
                                title="Confirm physical handover?"
                                description={
                                  <>
                                    Confirm that you have handed over &ldquo;{req.item.title}&rdquo;
                                    to {req.requester.full_name}. The transaction updates once both
                                    participants confirm.
                                  </>
                                }
                                confirmLabel="Confirm handover"
                                onConfirm={() =>
                                  handleAction(req.id, "confirm_handover", "incoming")
                                }
                              />
                            )}
                            <ConfirmDialog
                              trigger={
                                <Button size="sm" variant="outline" disabled={isBusy}>
                                  <X />
                                  Cancel
                                </Button>
                              }
                              title="Cancel accepted request?"
                              description={
                                <>
                                  Cancel this accepted request before handover completes. Reserved
                                  items will be made available again.
                                </>
                              }
                              confirmLabel="Cancel request"
                              destructive
                              onConfirm={() => handleAction(req.id, "cancel", "incoming")}
                            />
                          </>
                        )}

                        {isExpiredNow && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleAction(req.id, "cancel", "incoming")}
                          >
                            {isBusy ? (
                              <Loader2 className="animate-spin" />
                            ) : (
                              <RefreshCw />
                            )}
                            Sync expired
                          </Button>
                        )}

                        {req.status === "borrowed" && (
                          ownerReturnDone ? (
                            <Button size="sm" variant="outline" disabled>
                              <CheckCircle2 className="text-success" />
                              Return confirmed
                            </Button>
                          ) : (
                            <ConfirmDialog
                              trigger={
                                <Button size="sm" disabled={isBusy}>
                                  <RotateCcw />
                                  Confirm return
                                </Button>
                              }
                              title="Confirm item returned?"
                              description={
                                <>
                                  Confirm you have received &ldquo;{req.item.title}&rdquo; back
                                  from {req.requester.full_name}. Once both confirm, the item
                                  becomes available again.
                                </>
                              }
                              confirmLabel="Confirm return"
                              onConfirm={() =>
                                handleAction(req.id, "confirm_return", "incoming")
                              }
                            />
                          )
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="outgoing">
          {outgoing.length === 0 ? (
            <EmptyState
              icon={Send}
              title="No outgoing requests yet"
              description="Explore the marketplace and send a request whenever something catches your eye."
              action={
                <Button asChild>
                  <Link href="/browse">Explore marketplace</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              {outgoing.map((req) => {
                const statusMeta = getRequestStatusMeta(req.status);
                const typeMeta = getListingTypeMeta(req.request_type || req.item.listing_type);
                const isBusy = busyId === req.id;
                const reqHandoverDone = Boolean(req.requester_handover_confirmed_at);
                const reqReturnDone = Boolean(req.requester_return_confirmed_at);
                const isExpiredNow =
                  nowMs !== null &&
                  req.expires_at !== null &&
                  (req.status === "pending" || req.status === "accepted") &&
                  new Date(req.expires_at).getTime() <= nowMs;
                const owner = req.owner || req.item.owner;

                return (
                  <Card key={req.id} className="overflow-hidden p-5">
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 flex-1 gap-4">
                        <Link
                          href={`/items/${req.item.id}`}
                          className="hidden h-20 w-24 shrink-0 overflow-hidden rounded-md border border-line bg-surface-sunken sm:block"
                        >
                          <img
                            src={req.item.images?.[0] || FALLBACK_ITEM_IMAGE}
                            alt={req.item.title}
                            className="h-full w-full object-cover"
                          />
                        </Link>

                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={statusMeta.badge}>{statusMeta.label}</Badge>
                            <Badge variant={typeMeta.badge}>{typeMeta.label}</Badge>
                            <ExpiryBadge req={req} nowMs={nowMs} />
                            <span className="text-xs text-ink-subtle">
                              Sent {formatRelativeDate(req.created_at)}
                            </span>
                          </div>

                          <Link
                            href={`/items/${req.item.id}`}
                            className="block text-base font-semibold text-ink hover:text-brand"
                          >
                            {req.item.title}
                          </Link>

                          {owner && (
                            <div className="flex items-center gap-2 text-xs text-ink-muted">
                              <Avatar className="h-5 w-5">
                                <AvatarImage
                                  src={owner.avatar_url || undefined}
                                  alt={owner.full_name}
                                />
                                <AvatarFallback className="text-[9px]">
                                  {getInitials(owner.full_name)}
                                </AvatarFallback>
                              </Avatar>
                              <span>
                                Owner: <strong className="text-ink">{owner.full_name}</strong>
                              </span>
                              {owner.location && <span>· {owner.location}</span>}
                            </div>
                          )}

                          {req.offered_item && (
                            <p className="text-xs text-ink-muted">
                              Offered:{" "}
                              <Link
                                href={`/items/${req.offered_item.id}`}
                                className="font-semibold text-brand hover:underline"
                              >
                                {req.offered_item.title}
                              </Link>
                            </p>
                          )}

                          <p className="rounded-md bg-surface-sunken px-3.5 py-2.5 text-sm leading-relaxed text-ink">
                            &ldquo;{req.message}&rdquo;
                          </p>

                          {req.status === "accepted" && (
                            <ConfirmationChecklist
                              heading="Handover confirmations (both required)"
                              firstLabel="Owner"
                              firstConfirmedAt={req.owner_handover_confirmed_at}
                              secondLabel="You"
                              secondConfirmedAt={req.requester_handover_confirmed_at}
                            />
                          )}

                          {req.status === "borrowed" && (
                            <ConfirmationChecklist
                              heading="Return confirmations (both required)"
                              firstLabel="Owner"
                              firstConfirmedAt={req.owner_return_confirmed_at}
                              secondLabel="You (borrower)"
                              secondConfirmedAt={req.requester_return_confirmed_at}
                            />
                          )}

                          <p className="text-xs text-ink-muted">{statusMeta.description}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:w-44 sm:shrink-0 sm:flex-col sm:items-stretch">
                        {req.status === "pending" && !isExpiredNow && (
                          <ConfirmDialog
                            trigger={
                              <Button size="sm" variant="outline" disabled={isBusy}>
                                Cancel request
                              </Button>
                            }
                            title="Cancel this request?"
                            description={
                              <>
                                Withdraw your request for &ldquo;{req.item.title}&rdquo;. You can
                                always reach out again later.
                              </>
                            }
                            confirmLabel="Cancel request"
                            destructive
                            onConfirm={() => handleAction(req.id, "cancel", "outgoing")}
                          />
                        )}

                        {req.status === "accepted" && !isExpiredNow && (
                          <>
                            {reqHandoverDone ? (
                              <Button size="sm" variant="outline" disabled>
                                <CheckCircle2 className="text-success" />
                                Handover confirmed
                              </Button>
                            ) : (
                              <ConfirmDialog
                                trigger={
                                  <Button size="sm" disabled={isBusy}>
                                    <CheckCircle2 />
                                    Confirm handover
                                  </Button>
                                }
                                title="Confirm physical handover?"
                                description={
                                  <>
                                    Confirm that you received &ldquo;{req.item.title}&rdquo;
                                    {req.offered_item
                                      ? ` and handed over "${req.offered_item.title}"`
                                      : ""}
                                    . The transaction updates once both participants confirm.
                                  </>
                                }
                                confirmLabel="Confirm handover"
                                onConfirm={() =>
                                  handleAction(req.id, "confirm_handover", "outgoing")
                                }
                              />
                            )}
                            <ConfirmDialog
                              trigger={
                                <Button size="sm" variant="outline" disabled={isBusy}>
                                  <X />
                                  Cancel
                                </Button>
                              }
                              title="Cancel accepted request?"
                              description={
                                <>
                                  Cancel this accepted request before handover completes. Reserved
                                  items will be released.
                                </>
                              }
                              confirmLabel="Cancel request"
                              destructive
                              onConfirm={() => handleAction(req.id, "cancel", "outgoing")}
                            />
                          </>
                        )}

                        {isExpiredNow && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleAction(req.id, "cancel", "outgoing")}
                          >
                            {isBusy ? (
                              <Loader2 className="animate-spin" />
                            ) : (
                              <RefreshCw />
                            )}
                            Sync expired
                          </Button>
                        )}

                        {req.status === "borrowed" && (
                          reqReturnDone ? (
                            <Button size="sm" variant="outline" disabled>
                              <CheckCircle2 className="text-success" />
                              Return confirmed
                            </Button>
                          ) : (
                            <ConfirmDialog
                              trigger={
                                <Button size="sm" disabled={isBusy}>
                                  <RotateCcw />
                                  Confirm return
                                </Button>
                              }
                              title="Confirm item returned?"
                              description={
                                <>
                                  Confirm that you have returned &ldquo;{req.item.title}&rdquo; to
                                  the owner. Once both confirm, the loan is completed.
                                </>
                              }
                              confirmLabel="Confirm return"
                              onConfirm={() =>
                                handleAction(req.id, "confirm_return", "outgoing")
                              }
                            />
                          )
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
