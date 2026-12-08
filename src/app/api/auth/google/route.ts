import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";
import { localGoogleLogin, signDemoSession } from "@/lib/data/local-store";
import { DEMO_SESSION_COOKIE } from "@/lib/supabase/middleware";

export async function POST(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const next = searchParams.get("next") || "/dashboard";

  if (!isSupabaseConfigured()) {
    const user = localGoogleLogin();
    const token = signDemoSession(user.id);
    const res = NextResponse.json({ redirectTo: next });
    res.cookies.set(DEMO_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Auth unavailable." }, { status: 500 });
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error || !data.url) {
    return NextResponse.json(
      { error: error?.message || "Failed to start Google sign-in." },
      { status: 400 }
    );
  }

  return NextResponse.json({ url: data.url });
}
