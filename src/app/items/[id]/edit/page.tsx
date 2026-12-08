import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ItemForm } from "@/components/items/item-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser, getItemById } from "@/lib/data/repository";

export const metadata: Metadata = {
  title: "Edit listing",
};

export const dynamic = "force-dynamic";

export default async function EditItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?redirectTo=${encodeURIComponent(`/items/${id}/edit`)}`);
  }

  const item = await getItemById(id);
  if (!item) {
    notFound();
  }
  if (item.owner_id !== user.id) {
    redirect(`/items/${id}`);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 animate-fade-in">
      <Card>
        <CardHeader className="space-y-2 border-b border-stone-100 pb-6 dark:border-stone-800">
          <CardTitle className="text-2xl font-bold tracking-tight">
            Edit listing
          </CardTitle>
          <CardDescription>
            Update photos, condition, or swap preferences for &ldquo;{item.title}&rdquo;.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <ItemForm mode="edit" initialItem={item} />
        </CardContent>
      </Card>
    </div>
  );
}
