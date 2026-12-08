import { NextResponse } from "next/server";
import { createItem, getCurrentUser, getItems } from "@/lib/data/repository";
import { itemSchema } from "@/lib/validations";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const items = await getItems({
    q: searchParams.get("q") || undefined,
    category: searchParams.get("category") || undefined,
    condition: searchParams.get("condition") || undefined,
    location: searchParams.get("location") || undefined,
    sort: searchParams.get("sort") || undefined,
    limit: searchParams.get("limit") ? Number(searchParams.get("limit")) : undefined,
  });
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in to list an item." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = itemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid item details." },
        { status: 400 }
      );
    }

    const item = await createItem(user.id, parsed.data);
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create listing.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
