import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PREFIXES = ["/api", "/auth", "/_next"];

function isPublic(pathname: string) {
  if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  if (pathname === "/login" || pathname === "/icon" || pathname === "/apple-icon" || pathname === "/sw.js") return true;
  return /\.[a-z0-9]+$/i.test(pathname);
}

function redirectTo(request: NextRequest, pathname: string) {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || request.nextUrl.host;
  const proto = (request.headers.get("x-forwarded-proto") || request.nextUrl.protocol || "http").replace(/:$/, "");
  return NextResponse.redirect(new URL(pathname, `${proto}://${host}`));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isPublic(pathname)) return NextResponse.next();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (url && anon && service) {
    let response = NextResponse.next({ request });
    const supabase = createServerClient(url, anon, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        },
      },
    });
    let userId: string | undefined;
    try {
      const { data } = await supabase.auth.getClaims();
      userId = data?.claims?.sub;
    } catch {
      userId = undefined;
    }
    if (!userId && pathname !== "/login") {
      return redirectTo(request, "/login");
    }
    if (userId && pathname === "/login") {
      return redirectTo(request, "/");
    }
    return response;
  }

  const hasSession = Boolean(request.cookies.get("forkcast_session")?.value);
  if (!hasSession && pathname !== "/login") return redirectTo(request, "/login");
  if (hasSession && pathname === "/login") return redirectTo(request, "/");
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
