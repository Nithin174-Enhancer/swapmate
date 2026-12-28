import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileView } from "@/components/account/profile-view";
import { AccountShell } from "@/components/layout/account-shell";
import { getCurrentUser, getDashboardData } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Profile & settings",
  description: "Update your SwapMate profile photo, name, and pickup location.",
};

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirectTo=/profile");
  }

  const data = await getDashboardData(user.id);
  const completedCount =
    data.incomingRequests.filter((r) => r.status === "completed").length +
    data.outgoingRequests.filter((r) => r.status === "completed").length;

  return (
    <AccountShell>
      <ProfileView
        user={user}
        stats={{
          listings: data.myListings.length,
          completed: completedCount,
          saved: data.savedItems.length,
        }}
      />
    </AccountShell>
  );
}
