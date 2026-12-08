import { NextResponse } from "next/server";
import { getCurrentUser, getSavedItemIds } from "@/lib/data/repository";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, savedIds: [] });
  }
  const savedIds = await getSavedItemIds(user.id);
  return NextResponse.json({ user, savedIds });
}
