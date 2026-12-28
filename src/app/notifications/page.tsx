import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bell, Inbox, Send } from "lucide-react";
import { AccountShell } from "@/components/layout/account-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentUser, getDashboardData } from "@/lib/data/repository";
import { getRequestStatusMeta } from "@/lib/listing";
import { formatRelativeDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Recent request activity on your SwapMate account.",
};

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirectTo=/notifications");
  }

  const data = await getDashboardData(user.id);

  // Derived purely from real Supabase/repository request records.
  const events = [
    ...data.incomingRequests.map((req) => ({
      id: `in-${req.id}`,
      direction: "incoming" as const,
      title: `${req.requester.full_name} sent a request for "${req.item.title}"`,
      subtitle: req.message,
      status: req.status,
      createdAt: req.created_at,
      href: "/requests",
    })),
    ...data.outgoingRequests
      .filter((r) => r.status !== "pending")
      .map((req) => ({
        id: `out-${req.id}`,
        direction: "outgoing" as const,
        title: `Your request for "${req.item.title}" is now ${getRequestStatusMeta(req.status).label.toLowerCase()}`,
        subtitle: getRequestStatusMeta(req.status).description,
        status: req.status,
        createdAt: req.created_at,
        href: "/requests?tab=outgoing",
      })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <AccountShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Account"
          title="Notifications"
          description="Updates from your incoming offers and outgoing requests."
          actions={
            <Button asChild variant="outline">
              <Link href="/requests">Open Requests</Link>
            </Button>
          }
        />

        {events.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You're all caught up"
            description="When someone sends a request or responds to yours, the update will show up here."
            action={
              <Button asChild variant="outline">
                <Link href="/browse">Explore marketplace</Link>
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-card">
            {events.map((event) => {
              const statusMeta = getRequestStatusMeta(event.status);
              const Icon = event.direction === "incoming" ? Inbox : Send;
              return (
                <li key={event.id}>
                  <Link
                    href={event.href}
                    className="flex items-start gap-4 p-4 transition-colors hover:bg-surface-sunken/70 sm:p-5"
                  >
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-ink">{event.title}</p>
                        <Badge variant={statusMeta.badge}>{statusMeta.label}</Badge>
                      </div>
                      <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted">
                        {event.subtitle}
                      </p>
                      <p className="text-xs text-ink-subtle">
                        {formatRelativeDate(event.createdAt)}
                      </p>
                    </div>
                    <ArrowRight
                      className="mt-2 h-4 w-4 shrink-0 text-ink-subtle"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AccountShell>
  );
}
