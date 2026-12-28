import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ListingsView } from "@/components/account/listings-view";
import { AccountShell } from "@/components/layout/account-shell";
import { getCurrentUser, getUserItems } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "My Listings",
  description: "Manage, edit, and track the items you've listed on SwapMate.",
};

export const dynamic = "force-dynamic";

export default async function MyListingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirectTo=/listings");
  }

  const listings = await getUserItems(user.id);

  return (
    <AccountShell>
      <ListingsView initialListings={listings} />
    </AccountShell>
  );
}
