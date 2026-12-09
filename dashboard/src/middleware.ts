/**
 * Edge presence gate (PRODUCTION-SPEC §4.5 layer 1): pages require a
 * session cookie to render at all. This is a fast gate only — the
 * authoritative session/RBAC validation happens in the API route
 * handlers and the bootstrap, on every request.
 */

import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/accept-invite"];
// Mirrors sessionCookieName() in src/server/config.ts: __Host- requires
// Secure, so plain-http local development uses the unprefixed name.
const COOKIE = process.env.SESSION_COOKIE_NAME
  || ((process.env.DASHBOARD_PUBLIC_URL ?? "").startsWith("http://") ? "valida_session" : "__Host-valida_session");

export function middleware(req: NextRequest): NextResponse {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }
  if (!req.cookies.get(COOKIE)) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|brand|fonts|favicon.ico).*)"],
};
