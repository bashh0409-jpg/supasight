import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabase/config";

function copyAuthCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));

  for (const name of ["cache-control", "expires", "pragma"]) {
    const value = source.headers.get(name);
    if (value) target.headers.set(name, value);
  }
}

export async function proxy(request: NextRequest) {
  const isSignInRequest = request.nextUrl.pathname === "/signin";

  if (!isSupabaseConfigured()) {
    if (isSignInRequest) return NextResponse.next();
    return NextResponse.redirect(
      new URL("/signin?error=setup", request.url),
    );
  }

  const { url, publishableKey } = getSupabaseConfig();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, cacheHeaders) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
        Object.entries(cacheHeaders).forEach(([name, value]) => {
          response.headers.set(name, value);
        });
      },
    },
  });

  const { data, error } = await supabase.auth.getClaims();

  if (error) {
    if (isSignInRequest) return response;
    const signIn = NextResponse.redirect(
      new URL("/signin?error=setup", request.url),
    );
    copyAuthCookies(response, signIn);
    return signIn;
  }

  if (!data?.claims) {
    if (isSignInRequest) return response;
    const signIn = NextResponse.redirect(
      new URL("/signin?auth=setup", request.url),
    );
    copyAuthCookies(response, signIn);
    return signIn;
  }

  if (isSignInRequest) {
    const projects = NextResponse.redirect(
      new URL("/projects", request.url),
    );
    copyAuthCookies(response, projects);
    return projects;
  }

  return response;
}

export const config = {
  matcher: ["/c/:path*", "/projects/:path*", "/signin/:path*", "/success"],
};
