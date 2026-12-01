import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  buildSharedCookieOptions,
  isSupabaseConfigured,
  resolveSafeRedirectTarget,
} from '@/lib/supabase/config';

type CookieToSet = { name: string; value: string; options?: CookieOptions };

const PUBLIC_PATHS = ['/login', '/auth/callback', '/api/mobile/bootstrap'];

export async function updateSession(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    // Allow immediate local UI exploration in Demo Mode before .env.local is configured
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });
  const hostname = request.nextUrl.hostname;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(
              name,
              value,
              buildSharedCookieOptions(options, hostname)
            );
          });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));
  const hasBearerHeader = Boolean(
    pathname.startsWith('/api/') && request.headers.get('authorization')?.startsWith('Bearer ')
  );

  if (!user && !isPublic && !hasBearerHeader) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  if (user && pathname === '/login') {
    const target = resolveSafeRedirectTarget(request.nextUrl.searchParams.get('next'));
    if (target.startsWith('http://') || target.startsWith('https://')) {
      return NextResponse.redirect(target);
    }
    const url = request.nextUrl.clone();
    url.pathname = target;
    url.search = '';
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
