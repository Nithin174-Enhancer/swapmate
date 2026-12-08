import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";
import { signupSchema } from "@/lib/validations";
import { localSignUp } from "@/lib/data/local-store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid sign-up details." },
        { status: 400 }
      );
    }

    const { fullName, email, password } = parsed.data;
    const origin = new URL(request.url).origin;

    if (!isSupabaseConfigured()) {
      const { user, verificationToken } = localSignUp({ fullName, email, password });
      const verificationUrl = `${origin}/auth/callback?demo_token=${encodeURIComponent(
        verificationToken
      )}&next=/dashboard`;

      return NextResponse.json({
        needsEmailVerification: true,
        email: user.email,
        demoVerificationUrl: verificationUrl,
      });
    }

    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json({ error: "Auth service unavailable." }, { status: 500 });
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      needsEmailVerification: !data.session,
      email,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to create account.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
