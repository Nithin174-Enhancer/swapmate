import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { getCurrentUser, getDashboardData } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Manage your SwapMate listings, swap requests, saved items, and profile.",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirectTo=/dashboard");
  }

  const data = await getDashboardData(user.id);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <DashboardClient
        user={user}
        initialListings={data.myListings}
        initialIncoming={data.incomingRequests}
        initialOutgoing={data.outgoingRequests}
        initialSaved={data.savedItems}
      />
    </div>
  );
}
