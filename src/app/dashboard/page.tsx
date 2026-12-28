import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Compass,
  Heart,
  Inbox,
  Package,
  Plus,
  Send,
} from "lucide-react";
import { AccountShell } from "@/components/layout/account-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser, getDashboardData } from "@/lib/data/repository";
import {
  FALLBACK_ITEM_IMAGE,
  getItemStatusMeta,
  getListingTypeMeta,
  getRequestStatusMeta,
} from "@/lib/listing";
import { formatRelativeDate, getInitials } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Overview of your SwapMate listings, requests, and saved items.",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirectTo=/dashboard");
  }

  const data = await getDashboardData(user.id);
  const firstName = (user.profile.full_name || "there").split(" ")[0];
  const pendingIncoming = data.incomingRequests.filter((r) => r.status === "pending");
  const activeOutgoing = data.outgoingRequests.filter(
    (r) => r.status === "pending" || r.status === "accepted" || r.status === "borrowed"
  );
  const recentListings = data.myListings.slice(0, 4);
  const actionableRequests = [
    ...pendingIncoming.map((req) => ({ kind: "incoming" as const, req })),
    ...data.incomingRequests
      .filter((r) => r.status === "accepted" || r.status === "borrowed")
      .map((req) => ({ kind: "incoming" as const, req })),
    ...activeOutgoing.map((req) => ({ kind: "outgoing" as const, req })),
  ].slice(0, 5);

  const summaryLinks = [
    {
      href: "/listings",
      label: "Active listings",
      value: data.myListings.filter((i) => i.status === "available").length,
      meta: `${data.myListings.length} total`,
      icon: Package,
    },
    {
      href: "/requests",
      label: "Pending incoming",
      value: pendingIncoming.length,
      meta: `${data.incomingRequests.length} received`,
      icon: Inbox,
      highlight: pendingIncoming.length > 0,
    },
    {
      href: "/requests?tab=outgoing",
      label: "Active outgoing",
      value: activeOutgoing.length,
      meta: `${data.outgoingRequests.length} sent`,
      icon: Send,
    },
    {
      href: "/saved",
      label: "Saved items",
      value: data.savedItems.length,
      meta: "Bookmarked",
      icon: Heart,
    },
  ];

  return (
    <AccountShell>
      <div className="space-y-6">
        {/* Personalized welcome banner */}
        <div className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="eyebrow">Dashboard</p>
            <h1 className="text-2xl font-bold text-ink">
              Welcome back, {firstName}
            </h1>
            <p className="text-sm text-ink-muted">
              {pendingIncoming.length > 0
                ? `You have ${pendingIncoming.length} incoming ${
                    pendingIncoming.length === 1 ? "request" : "requests"
                  } waiting for a reply.`
                : "Everything is up to date. List an item or explore what's new on campus."}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/browse">
                <Compass />
                Explore
              </Link>
            </Button>
            <Button asChild>
              <Link href="/items/new">
                <Plus />
                List an item
              </Link>
            </Button>
          </div>
        </div>

        {/* Compact activity links */}
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {summaryLinks.map(({ href, label, value, meta, icon: Icon, highlight }) => (
            <Link
              key={label}
              href={href}
              className="group rounded-lg border border-line bg-surface p-4 shadow-card transition-[border-color,box-shadow] hover:border-brand-secondary/50 hover:shadow-raised"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">{label}</span>
                <Icon
                  className={
                    highlight
                      ? "h-4 w-4 text-brand"
                      : "h-4 w-4 text-ink-subtle group-hover:text-brand"
                  }
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2.5 text-2xl font-bold tabular-nums text-ink">{value}</p>
              <p className="mt-0.5 text-xs text-ink-subtle">{meta}</p>
            </Link>
          ))}
        </div>

        {/* Main 2-column content */}
        <div className="grid gap-6 xl:grid-cols-2">
          {/* Pending & active requests */}
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-line pb-4">
              <CardTitle>Requests &amp; activity</CardTitle>
              <Link
                href="/requests"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="flex-1 p-0">
              {actionableRequests.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    compact
                    icon={Inbox}
                    title="No active requests"
                    description="New offers and requests you send will appear here."
                    action={
                      <Button asChild size="sm" variant="outline">
                        <Link href="/browse">Explore items</Link>
                      </Button>
                    }
                    className="border-0 bg-transparent py-8"
                  />
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {actionableRequests.map(({ kind, req }) => {
                    const statusMeta = getRequestStatusMeta(req.status);
                    return (
                      <li key={req.id}>
                        <Link
                          href={kind === "incoming" ? "/requests" : "/requests?tab=outgoing"}
                          className="flex items-center gap-3.5 px-6 py-3.5 transition-colors hover:bg-surface-sunken/70"
                        >
                          <Avatar className="h-9 w-9">
                            <AvatarImage
                              src={
                                kind === "incoming"
                                  ? req.requester.avatar_url || undefined
                                  : undefined
                              }
                              alt={
                                kind === "incoming"
                                  ? req.requester.full_name
                                  : req.item.title
                              }
                            />
                            <AvatarFallback className="text-[11px]">
                              {getInitials(
                                kind === "incoming"
                                  ? req.requester.full_name
                                  : req.item.title
                              )}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-ink">
                              {kind === "incoming"
                                ? `${req.requester.full_name} → ${req.item.title}`
                                : `You requested ${req.item.title}`}
                            </p>
                            <p className="text-xs text-ink-muted">
                              {kind === "incoming" ? "Incoming" : "Outgoing"} ·{" "}
                              {formatRelativeDate(req.created_at)}
                            </p>
                          </div>
                          <Badge variant={statusMeta.badge} className="shrink-0">
                            {statusMeta.label}
                          </Badge>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Recent listings */}
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-line pb-4">
              <CardTitle>Recent listings</CardTitle>
              <Link
                href="/listings"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
              >
                Manage all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="flex-1 p-0">
              {recentListings.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    compact
                    icon={Package}
                    title="No listings yet"
                    description="Share textbooks, gadgets, or room essentials with classmates."
                    action={
                      <Button asChild size="sm">
                        <Link href="/items/new">List an item</Link>
                      </Button>
                    }
                    className="border-0 bg-transparent py-8"
                  />
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {recentListings.map((item) => {
                    const typeMeta = getListingTypeMeta(item.listing_type);
                    const statusMeta = getItemStatusMeta(item.status);
                    return (
                      <li key={item.id}>
                        <Link
                          href={`/items/${item.id}`}
                          className="flex items-center gap-3.5 px-6 py-3.5 transition-colors hover:bg-surface-sunken/70"
                        >
                          <img
                            src={item.images[0] || FALLBACK_ITEM_IMAGE}
                            alt={item.title}
                            className="h-12 w-16 shrink-0 rounded-md border border-line object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-ink">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-ink-muted">
                              {typeMeta.label} · {item.condition} ·{" "}
                              {formatRelativeDate(item.created_at)}
                            </p>
                          </div>
                          <Badge variant={statusMeta.badge} className="shrink-0">
                            {statusMeta.label}
                          </Badge>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AccountShell>
  );
}
