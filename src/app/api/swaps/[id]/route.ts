import { NextResponse } from "next/server";
import { getCurrentUser, performSwapAction } from "@/lib/data/repository";
import { toSwapWorkflowError } from "@/lib/swap-errors";
import { swapActionSchema } from "@/lib/validations";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!id || typeof id !== "string") {
    return NextResponse.json({ error: "Invalid request ID." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = swapActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            "Invalid workflow action. Allowed actions: accept, decline, cancel, confirm_handover, confirm_return.",
        },
        { status: 400 }
      );
    }

    const updated = await performSwapAction(user.id, id, parsed.data.action);
    return NextResponse.json({ swapRequest: updated });
  } catch (err) {
    const mapped = toSwapWorkflowError(err, "Failed to update request.");
    return NextResponse.json(
      { error: mapped.message, code: mapped.code },
      { status: mapped.status }
    );
  }
}
