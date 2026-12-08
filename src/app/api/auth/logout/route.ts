import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";
import { DEMO_SESSION_COOKIE } from "@/lib/supabase/middleware";

export async function POST() {
  if (!isSupabaseConfigured()) {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(DEMO_SESSION_COOKIE);
    return res;
  }

  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  return NextResponse.json({ ok: true });
}
