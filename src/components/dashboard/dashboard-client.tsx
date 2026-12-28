"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Heart,
  Inbox,
  Loader2,
  Package,
  Pencil,
  Plus,
  Send,
  Settings,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ItemCard } from "@/components/items/item-card";
import { ShareButton } from "@/components/items/share-button";
import { useAuth } from "@/components/providers/auth-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatRelativeDate, getInitials } from "@/lib/utils";
import { profileSchema, type ProfileInput } from "@/lib/validations";
import type {
  AuthUser,
  ItemWithOwner,
  SwapRequestStatus,
  SwapRequestWithDetails,
} from "@/types/database";

interface DashboardClientProps {
  user: AuthUser;
  initialListings: ItemWithOwner[];
  initialIncoming: SwapRequestWithDetails[];
  initialOutgoing: SwapRequestWithDetails[];
  initialSaved: ItemWithOwner[];
}

function statusBadgeVariant(status: SwapRequestStatus) {
  switch (status) {
    case "accepted":
      return "default";
    case "completed":
      return "success";
    case "declined":
    case "cancelled":
      return "destructive";
    default:
      return "warning";
  }
}

export function DashboardClient({
  user,
  initialListings,
  initialIncoming,
  initialOutgoing,
  initialSaved,
}: DashboardClientProps) {
  const router = useRouter();
  const { refreshAuth } = useAuth();

  const [listings, setListings] = React.useState(initialListings);
  const [incoming, setIncoming] = React.useState(initialIncoming);
  const [outgoing, setOutgoing] = React.useState(initialOutgoing);
  const [saved] = React.useState(initialSaved);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = React.useState(false);

  const profileForm = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: user.profile.full_name || "",
      location: user.profile.location || "",
      avatar_url: user.profile.avatar_url || "",
    },
  });

  const handleDeleteListing = async (id: string, title: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/items/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to delete listing.");
        return;
      }
      setListings((prev) => prev.filter((item) => item.id !== id));
      toast.success(`Removed "${title}"`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleSwapAction = async (
    requestId: string,
    status: SwapRequestStatus,
    listType: "incoming" | "outgoing"
  ) => {
    const actionMap: Partial<Record<SwapRequestStatus, string>> = {
      accepted: "accept",
      declined: "decline",
      cancelled: "cancel",
      completed: "confirm_handover",
    };
    const action = actionMap[status];
    if (!action) return;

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
        return;
      }

      const updater = (prev: SwapRequestWithDetails[]) =>
        prev.map((r) => (r.id === requestId ? { ...r, status } : r));

      if (listType === "incoming") {
        setIncoming(updater);
      } else {
        setOutgoing(updater);
      }

      if (status === "completed") {
        const req = (listType === "incoming" ? incoming : outgoing).find(
          (r) => r.id === requestId
        );
        if (req) {
          setListings((prev) =>
            prev.map((l) =>
              l.id === req.item_id ? { ...l, status: "swapped" } : l
            )
          );
        }
      }

      toast.success(`Request marked as ${status}.`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not upload avatar.");
        return;
      }
      profileForm.setValue("avatar_url", data.url);
      toast.success("Avatar uploaded — click Save changes to apply.");
    } finally {
      setAvatarUploading(false);
    }
  };

  const onSaveProfile = async (values: ProfileInput) => {
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update profile.");
        return;
      }
      await refreshAuth();
      toast.success("Profile updated.");
      router.refresh();
    } catch {
      toast.error("Something went wrong.");
    }
  };

  const pendingIncomingCount = incoming.filter((r) => r.status === "pending").length;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar className="h-14 w-14">
            <AvatarImage
              src={user.profile.avatar_url || undefined}
              alt={user.profile.full_name}
            />
            <AvatarFallback className="text-base">
              {getInitials(user.profile.full_name)}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
              Hi, {user.profile.full_name || "Neighbor"}
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              {user.profile.location || user.email}
            </p>
          </div>
        </div>

        <Button asChild className="w-fit gap-1.5">
          <Link href="/items/new">
            <Plus className="h-4 w-4" />
            List an item
          </Link>
        </Button>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-stone-500">My listings</p>
          <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-50">
            {listings.length}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-stone-500">Incoming requests</p>
          <p className="mt-2 text-2xl font-bold text-[#0D9488]">
            {incoming.length}
            {pendingIncomingCount > 0 && (
              <span className="ml-2 text-xs font-medium text-amber-600">
                ({pendingIncomingCount} pending)
              </span>
            )}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-stone-500">Outgoing requests</p>
          <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-50">
            {outgoing.length}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-stone-500">Saved items</p>
          <p className="mt-2 text-2xl font-bold text-stone-900 dark:text-stone-50">
            {saved.length}
          </p>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="listings">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="listings">
            <Package className="h-4 w-4" />
            My listings ({listings.length})
          </TabsTrigger>
          <TabsTrigger value="incoming">
            <Inbox className="h-4 w-4" />
            Incoming ({incoming.length})
          </TabsTrigger>
          <TabsTrigger value="outgoing">
            <Send className="h-4 w-4" />
            Outgoing ({outgoing.length})
          </TabsTrigger>
          <TabsTrigger value="saved">
            <Heart className="h-4 w-4" />
            Saved ({saved.length})
          </TabsTrigger>
          <TabsTrigger value="profile">
            <Settings className="h-4 w-4" />
            Profile settings
          </TabsTrigger>
        </TabsList>

        {/* My Listings Tab */}
        <TabsContent value="listings">
          {listings.length === 0 ? (
            <Card className="p-12 text-center">
              <p className="text-base font-medium text-stone-800 dark:text-stone-200">
                You haven&apos;t listed any items yet
              </p>
              <p className="mt-1 text-sm text-stone-500">
                Share something you no longer use to start swapping with neighbors.
              </p>
              <Button asChild className="mt-5">
                <Link href="/items/new">List your first item</Link>
              </Button>
            </Card>
          ) : (
            <div className="space-y-4">
              {listings.map((item) => (
                <Card key={item.id} className="overflow-hidden">
                  <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                      <Link
                        href={`/items/${item.id}`}
                        className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-stone-100 dark:bg-stone-800"
                      >
                        <img
                          src={item.images[0] || "/seed/espresso.svg"}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      </Link>
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge>{item.listing_type}</Badge>
                          <Badge variant="outline">{item.condition}</Badge>
                          <Badge
                            variant={
                              item.status === "swapped" ? "success" : "secondary"
                            }
                          >
                            {item.status}
                          </Badge>
                        </div>
                        <Link
                          href={`/items/${item.id}`}
                          className="block truncate text-base font-semibold text-stone-900 hover:text-[#0D9488] dark:text-stone-100"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-stone-500">
                          {item.category} · {item.location} ·{" "}
                          {formatRelativeDate(item.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <ShareButton
                        itemId={item.id}
                        title={item.title}
                        size="sm"
                        variant="outline"
                      />
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/items/${item.id}`} className="gap-1.5">
                          <ExternalLink className="h-3.5 w-3.5" />
                          View
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/items/${item.id}/edit`} className="gap-1.5">
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === item.id}
                        onClick={() => handleDeleteListing(item.id, item.title)}
                        className="gap-1.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400"
                      >
                        {busyId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        Delete
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Incoming Requests Tab */}
        <TabsContent value="incoming">
          {incoming.length === 0 ? (
            <Card className="p-12 text-center">
              <p className="text-base font-medium text-stone-800 dark:text-stone-200">
                No incoming swap requests yet
              </p>
              <p className="mt-1 text-sm text-stone-500">
                When neighbors want to swap for your items, their offers appear here.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {incoming.map((req) => (
                <Card key={req.id} className="p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage
                            src={req.requester.avatar_url || undefined}
                            alt={req.requester.full_name}
                          />
                          <AvatarFallback>
                            {getInitials(req.requester.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                            {req.requester.full_name}{" "}
                            <span className="font-normal text-stone-500">
                              wants{" "}
                            </span>
                            <Link
                              href={`/items/${req.item.id}`}
                              className="text-[#0D9488] hover:underline"
                            >
                              {req.item.title}
                            </Link>
                          </p>
                          <p className="text-xs text-stone-500">
                            {formatRelativeDate(req.created_at)}
                          </p>
                        </div>
                      </div>

                      {req.offered_item && (
                        <div className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs dark:border-stone-800 dark:bg-stone-800/50">
                          Offering in return:{" "}
                          <Link
                            href={`/items/${req.offered_item.id}`}
                            className="font-semibold text-[#0D9488] hover:underline"
                          >
                            {req.offered_item.title}
                          </Link>{" "}
                          ({req.offered_item.condition})
                        </div>
                      )}

                      <p className="text-sm text-stone-700 dark:text-stone-300">
                        &ldquo;{req.message}&rdquo;
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statusBadgeVariant(req.status)}>
                        {req.status}
                      </Badge>

                      {req.status === "pending" && (
                        <>
                          <Button
                            size="sm"
                            disabled={busyId === req.id}
                            onClick={() =>
                              handleSwapAction(req.id, "accepted", "incoming")
                            }
                            className="gap-1.5"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === req.id}
                            onClick={() =>
                              handleSwapAction(req.id, "declined", "incoming")
                            }
                            className="gap-1.5"
                          >
                            <X className="h-3.5 w-3.5" />
                            Decline
                          </Button>
                        </>
                      )}

                      {req.status === "accepted" && (
                        <Button
                          size="sm"
                          disabled={busyId === req.id}
                          onClick={() =>
                            handleSwapAction(req.id, "completed", "incoming")
                          }
                          className="gap-1.5"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark completed
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Outgoing Requests Tab */}
        <TabsContent value="outgoing">
          {outgoing.length === 0 ? (
            <Card className="p-12 text-center">
              <p className="text-base font-medium text-stone-800 dark:text-stone-200">
                No outgoing requests yet
              </p>
              <p className="mt-1 text-sm text-stone-500">
                Browse community items and send a swap request when something catches
                your eye.
              </p>
              <Button asChild variant="outline" className="mt-5">
                <Link href="/browse">Browse items</Link>
              </Button>
            </Card>
          ) : (
            <div className="space-y-4">
              {outgoing.map((req) => (
                <Card key={req.id} className="p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/items/${req.item.id}`}
                          className="text-base font-semibold text-stone-900 hover:text-[#0D9488] dark:text-stone-100"
                        >
                          {req.item.title}
                        </Link>
                        <Badge variant="outline">{req.item.listing_type}</Badge>
                      </div>

                      {req.offered_item && (
                        <p className="text-xs text-stone-500">
                          Offered: {req.offered_item.title}
                        </p>
                      )}

                      <p className="text-sm text-stone-700 dark:text-stone-300">
                        &ldquo;{req.message}&rdquo;
                      </p>
                      <p className="text-xs text-stone-400">
                        Sent {formatRelativeDate(req.created_at)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statusBadgeVariant(req.status)}>
                        {req.status}
                      </Badge>

                      {req.status === "pending" && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === req.id}
                          onClick={() =>
                            handleSwapAction(req.id, "cancelled", "outgoing")
                          }
                        >
                          Cancel
                        </Button>
                      )}

                      {req.status === "accepted" && (
                        <Button
                          size="sm"
                          disabled={busyId === req.id}
                          onClick={() =>
                            handleSwapAction(req.id, "completed", "outgoing")
                          }
                          className="gap-1.5"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark completed
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Saved Items Tab */}
        <TabsContent value="saved">
          {saved.length === 0 ? (
            <Card className="p-12 text-center">
              <p className="text-base font-medium text-stone-800 dark:text-stone-200">
                No saved items yet
              </p>
              <p className="mt-1 text-sm text-stone-500">
                Tap the heart icon on any listing to bookmark it for later.
              </p>
              <Button asChild variant="outline" className="mt-5">
                <Link href="/browse">Explore items</Link>
              </Button>
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {saved.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Profile Settings Tab */}
        <TabsContent value="profile">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle>Profile settings</CardTitle>
              <CardDescription>
                Update how your name, neighborhood, and avatar appear on your listings.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={profileForm.handleSubmit(onSaveProfile)}
                className="space-y-5"
              >
                <div className="flex items-center gap-4">
                  <Avatar className="h-16 w-16">
                    <AvatarImage
                      src={profileForm.watch("avatar_url") || undefined}
                      alt={profileForm.watch("full_name")}
                    />
                    <AvatarFallback className="text-lg">
                      {getInitials(profileForm.watch("full_name") || "SM")}
                    </AvatarFallback>
                  </Avatar>

                  <div>
                    <Label
                      htmlFor="avatar-upload"
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-200"
                    >
                      {avatarUploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      Upload photo
                    </Label>
                    <input
                      id="avatar-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={handleAvatarUpload}
                    />
                    <p className="mt-1.5 text-xs text-stone-500">
                      JPG, PNG or WebP up to 5 MB.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profile-name">Full name</Label>
                  <Input
                    id="profile-name"
                    {...profileForm.register("full_name")}
                  />
                  {profileForm.formState.errors.full_name && (
                    <p className="text-xs text-rose-600">
                      {profileForm.formState.errors.full_name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profile-location">Location</Label>
                  <Input
                    id="profile-location"
                    placeholder="e.g., Portland, OR"
                    {...profileForm.register("location")}
                  />
                </div>

                <Button
                  type="submit"
                  disabled={profileForm.formState.isSubmitting}
                >
                  {profileForm.formState.isSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Save changes
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
