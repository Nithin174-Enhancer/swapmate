import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";
import { forgotPasswordSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({
        message: `If an account exists for ${parsed.data.email}, a password reset link has been sent.`,
      });
    }

    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json({ error: "Auth unavailable." }, { status: 500 });
    }

    const origin = new URL(request.url).origin;
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${origin}/auth/callback?next=/dashboard`,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      message: `If an account exists for ${parsed.data.email}, a password reset link has been sent.`,
    });
  } catch {
    return NextResponse.json({ error: "Could not process request." }, { status: 400 });
  }
}
