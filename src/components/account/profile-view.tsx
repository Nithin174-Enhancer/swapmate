"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Loader2, Mail, MapPin, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/auth-provider";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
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
import { getInitials } from "@/lib/utils";
import { profileSchema, type ProfileInput } from "@/lib/validations";
import type { AuthUser } from "@/types/database";

interface ProfileViewProps {
  user: AuthUser;
  stats: { listings: number; completed: number; saved: number };
}

export function ProfileView({ user, stats }: ProfileViewProps) {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [avatarUploading, setAvatarUploading] = React.useState(false);

  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: user.profile.full_name || "",
      location: user.profile.location || "",
      avatar_url: user.profile.avatar_url || "",
    },
  });

  const avatarUrl = useWatch({ control: form.control, name: "avatar_url" });
  const fullName = useWatch({ control: form.control, name: "full_name" });

  // Optional academic fields if present on profile row (migration 003) without changing types.
  const rawProfile = user.profile as unknown as Record<string, unknown>;
  const registerNumber =
    typeof rawProfile.register_number === "string" && rawProfile.register_number
      ? rawProfile.register_number
      : null;
  const department =
    typeof rawProfile.department === "string" && rawProfile.department
      ? rawProfile.department
      : null;
  const academicYear =
    typeof rawProfile.academic_year === "string" && rawProfile.academic_year
      ? rawProfile.academic_year
      : null;
  const hasAcademicInfo = Boolean(registerNumber || department || academicYear);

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
      form.setValue("avatar_url", data.url, { shouldDirty: true });
      toast.success("Photo uploaded — click Save changes to apply.");
    } catch {
      toast.error("Upload failed. Please try again.");
    } finally {
      setAvatarUploading(false);
    }
  };

  const onSave = async (values: ProfileInput) => {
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

  const memberSince = new Date(user.profile.created_at).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile & settings"
        description="Manage how your name, photo, and pickup location appear to other students."
      />

      <div className="grid gap-6 xl:grid-cols-[18rem_1fr]">
        {/* Student profile summary card */}
        <Card className="h-fit">
          <CardContent className="space-y-5 p-6">
            <div className="flex flex-col items-center text-center">
              <Avatar className="h-20 w-20">
                <AvatarImage
                  src={avatarUrl || user.profile.avatar_url || undefined}
                  alt={fullName || user.profile.full_name}
                />
                <AvatarFallback className="text-xl">
                  {getInitials(fullName || user.profile.full_name || "SM")}
                </AvatarFallback>
              </Avatar>
              <h2 className="mt-3.5 text-base font-semibold text-ink">
                {user.profile.full_name}
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="truncate">{user.email}</span>
              </p>
              {user.profile.location && (
                <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
                  <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  {user.profile.location}
                </p>
              )}
              <Badge variant="default" className="mt-3">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Member since {memberSince}
              </Badge>
            </div>

            <div className="grid grid-cols-3 divide-x divide-line border-t border-line pt-4 text-center">
              <div>
                <p className="text-lg font-bold tabular-nums text-ink">{stats.listings}</p>
                <p className="text-[11px] text-ink-muted">Listings</p>
              </div>
              <div>
                <p className="text-lg font-bold tabular-nums text-ink">{stats.completed}</p>
                <p className="text-[11px] text-ink-muted">Completed</p>
              </div>
              <div>
                <p className="text-lg font-bold tabular-nums text-ink">{stats.saved}</p>
                <p className="text-[11px] text-ink-muted">Saved</p>
              </div>
            </div>

            {hasAcademicInfo && (
              <dl className="space-y-2.5 border-t border-line pt-4 text-xs">
                {registerNumber && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-subtle">Register no.</dt>
                    <dd className="font-mono font-medium text-ink">{registerNumber}</dd>
                  </div>
                )}
                {department && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-subtle">Department</dt>
                    <dd className="font-medium text-ink">{department}</dd>
                  </div>
                )}
                {academicYear && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-ink-subtle">Academic year</dt>
                    <dd className="font-medium text-ink">{academicYear}</dd>
                  </div>
                )}
              </dl>
            )}
          </CardContent>
        </Card>

        {/* Edit settings form */}
        <Card>
          <CardHeader className="border-b border-line pb-5">
            <CardTitle>Public profile</CardTitle>
            <CardDescription>
              This information is shown alongside your listings and requests.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={form.handleSubmit(onSave)} className="space-y-5">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar className="h-16 w-16">
                  <AvatarImage
                    src={avatarUrl || undefined}
                    alt={fullName || "Profile photo"}
                  />
                  <AvatarFallback className="text-lg">
                    {getInitials(fullName || "SM")}
                  </AvatarFallback>
                </Avatar>

                <div className="space-y-1">
                  <Label
                    htmlFor="avatar-upload"
                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-surface-sunken"
                  >
                    {avatarUploading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />
                    ) : (
                      <Upload className="h-3.5 w-3.5 text-brand" />
                    )}
                    {avatarUploading ? "Uploading…" : "Change photo"}
                  </Label>
                  <input
                    id="avatar-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={handleAvatarUpload}
                  />
                  <p className="text-xs text-ink-muted">JPG, PNG or WebP up to 5 MB.</p>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  id="profile-name"
                  label="Full name"
                  error={form.formState.errors.full_name?.message}
                >
                  <Input
                    id="profile-name"
                    aria-invalid={Boolean(form.formState.errors.full_name)}
                    {...form.register("full_name")}
                  />
                </FormField>

                <FormField
                  id="profile-location"
                  label="Default pickup location"
                  error={form.formState.errors.location?.message}
                >
                  <Input
                    id="profile-location"
                    placeholder="e.g., North Campus, Main Library"
                    {...form.register("location")}
                  />
                </FormField>
              </div>

              <FormField
                id="profile-email"
                label="Email address"
                hint="Managed by your authentication provider and cannot be edited here."
              >
                <Input
                  id="profile-email"
                  value={user.email}
                  readOnly
                  disabled
                  className="bg-surface-sunken"
                />
              </FormField>

              <div className="flex justify-end border-t border-line pt-5">
                <Button type="submit" disabled={form.formState.isSubmitting || avatarUploading}>
                  {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
                  Save changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
