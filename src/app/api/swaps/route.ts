import { NextResponse } from "next/server";
import { createSwapRequest, getCurrentUser } from "@/lib/data/repository";
import { toSwapWorkflowError } from "@/lib/swap-errors";
import { swapRequestSchema } from "@/lib/validations";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please log in to request a swap." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const parsed = swapRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid swap request." },
        { status: 400 }
      );
    }

    const swapRequest = await createSwapRequest(user.id, parsed.data);
    return NextResponse.json({ swapRequest }, { status: 201 });
  } catch (err) {
    const mapped = toSwapWorkflowError(err, "Could not send swap request.");
    return NextResponse.json(
      { error: mapped.message, code: mapped.code },
      { status: mapped.status }
    );
  }
}
