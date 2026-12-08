import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, updateSwapRequestStatus } from "@/lib/data/repository";

const statusSchema = z.object({
  status: z.enum(["accepted", "declined", "completed", "cancelled"]),
});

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
    const body = await request.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
    }

    const updated = await updateSwapRequestStatus(user.id, id, parsed.data.status);
    return NextResponse.json({ swapRequest: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update request.";
    return NextResponse.json({ error: message }, { status: 403 });
  }
}
