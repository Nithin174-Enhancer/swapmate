import { NextResponse } from "next/server";
import { getCurrentUser, toggleSavedItem } from "@/lib/data/repository";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in to save items." }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const result = await toggleSavedItem(user.id, id);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update saved items.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
