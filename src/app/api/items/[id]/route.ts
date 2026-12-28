import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteItem, getCurrentUser, getItemById, updateItem } from "@/lib/data/repository";
import { itemSchema } from "@/lib/validations";

const ownerStatusSchema = z.enum(["available", "unavailable"]);
const itemPatchSchema = itemSchema.partial().extend({
  status: ownerStatusSchema.optional(),
});

const LOCKED_ITEM_STATUSES = new Set(["pending", "swapped", "given", "borrowed"]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const item = await getItemById(id);
  if (!item) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }
  return NextResponse.json({ item });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const existing = await getItemById(id);
    if (!existing) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }
    if (existing.owner_id !== user.id) {
      return NextResponse.json(
        { error: "You can only update your own listings." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = itemPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update fields." },
        { status: 400 }
      );
    }

    if (
      parsed.data.status !== undefined &&
      parsed.data.status !== existing.status &&
      LOCKED_ITEM_STATUSES.has(existing.status)
    ) {
      return NextResponse.json(
        {
          error: `Cannot manually change status while an item is "${existing.status}".`,
        },
        { status: 409 }
      );
    }

    const updated = await updateItem(user.id, id, parsed.data);
    return NextResponse.json({ item: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update item.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    await deleteItem(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete item.";
    return NextResponse.json({ error: message }, { status: 403 });
  }
}
