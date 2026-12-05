import { type NextRequest, NextResponse } from "next/server";

import { LOCALE_COOKIE, routeRequest } from "@/i18n/routing";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Locale routing: English at the root, Spanish under /es (see i18n/routing.ts). */
export function proxy(request: NextRequest) {
  const decision = routeRequest(request.nextUrl.pathname, {
    acceptLanguage: request.headers.get("accept-language"),
    cookieLocale: request.cookies.get(LOCALE_COOKIE)?.value,
  });

  if (decision.action === "redirect") {
    const url = request.nextUrl.clone();
    url.pathname = decision.pathname;
    return NextResponse.redirect(url);
  }

  let response: NextResponse;
  if (decision.action === "rewrite") {
    const url = request.nextUrl.clone();
    url.pathname = decision.pathname;
    response = NextResponse.rewrite(url);
  } else {
    response = NextResponse.next();
  }
  // Remember the language the visitor is reading, so `/` stops auto-redirecting.
  response.cookies.set(LOCALE_COOKIE, decision.locale, {
    path: "/",
    maxAge: ONE_YEAR,
    sameSite: "lax",
  });
  return response;
}

export const config = {
  // Pages only: skip Next internals, the NFT metadata API and any file (has a dot).
  matcher: ["/((?!_next/|nft/|.*\\..*).*)"],
};
