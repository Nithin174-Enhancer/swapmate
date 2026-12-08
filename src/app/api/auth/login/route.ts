import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";
import { loginSchema } from "@/lib/validations";
import { localLogin, signDemoSession } from "@/lib/data/local-store";
import { DEMO_SESSION_COOKIE } from "@/lib/supabase/middleware";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials." },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;

    if (!isSupabaseConfigured()) {
      const user = localLogin(email, password);
      const token = signDemoSession(user.id);
      const res = NextResponse.json({ user });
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
      return NextResponse.json({ error: "Auth service unavailable." }, { status: 500 });
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }

    return NextResponse.json({ user: data.user });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to sign in.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
