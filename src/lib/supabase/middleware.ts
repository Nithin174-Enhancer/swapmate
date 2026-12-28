import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/utils";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/items/new",
  "/listings",
  "/requests",
  "/saved",
  "/notifications",
  "/profile",
];
const STALE_DEMO_COOKIE = "swapmate_demo_session";

function isProtectedPath(pathname: string): boolean {
  if (
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return true;
  }
  return /^\/items\/[^/]+\/edit\/?$/.test(pathname);
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const pathname = request.nextUrl.pathname;
  const needsAuth = isProtectedPath(pathname);

  // Clear any legacy demo session cookie so browsers never stay stuck on an old session.
  const hasStaleDemoCookie = request.cookies.has(STALE_DEMO_COOKIE);

  if (!isSupabaseConfigured()) {
    if (needsAuth) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirectTo", `${pathname}${request.nextUrl.search}`);
      const redirectRes = NextResponse.redirect(loginUrl);
      if (hasStaleDemoCookie) redirectRes.cookies.delete(STALE_DEMO_COOKIE);
      return redirectRes;
    }
    if (hasStaleDemoCookie) response.cookies.delete(STALE_DEMO_COOKIE);
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (needsAuth && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirectTo", `${pathname}${request.nextUrl.search}`);
    const redirectRes = NextResponse.redirect(loginUrl);
    if (hasStaleDemoCookie) redirectRes.cookies.delete(STALE_DEMO_COOKIE);
    return redirectRes;
  }

  if (hasStaleDemoCookie) {
    response.cookies.delete(STALE_DEMO_COOKIE);
  }

  return response;
}
