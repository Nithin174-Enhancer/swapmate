import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RequestsView } from "@/components/account/requests-view";
import { AccountShell } from "@/components/layout/account-shell";
import { getCurrentUser, getDashboardData } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Requests",
  description: "Manage your incoming and outgoing SwapMate requests.",
};

export const dynamic = "force-dynamic";

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirectTo=/requests");
  }

  const sp = await searchParams;
  const data = await getDashboardData(user.id);
  const defaultTab = sp.tab === "outgoing" ? "outgoing" : "incoming";
  return (
    <AccountShell>
      <RequestsView
        initialIncoming={data.incomingRequests}
        initialOutgoing={data.outgoingRequests}
        defaultTab={defaultTab}
      />
    </AccountShell>
  );
}
