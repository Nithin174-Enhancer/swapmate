import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";
import { localVerifyEmail, signDemoSession } from "@/lib/data/local-store";
import { DEMO_SESSION_COOKIE } from "@/lib/supabase/middleware";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const demoToken = searchParams.get("demo_token");
  const nextParam = searchParams.get("next") || "/dashboard";
  const safeNext = nextParam.startsWith("/") ? nextParam : "/dashboard";

  if (!isSupabaseConfigured() && demoToken) {
    try {
      const user = localVerifyEmail(demoToken);
      const token = signDemoSession(user.id);
      const res = NextResponse.redirect(`${origin}${safeNext}`);
      res.cookies.set(DEMO_SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    } catch {
      return NextResponse.redirect(`${origin}/login?error=verification_failed`);
    }
  }

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
