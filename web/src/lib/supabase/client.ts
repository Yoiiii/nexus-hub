'use client';

import { createBrowserClient } from '@supabase/ssr';
import { getSharedCookieDomain } from '@/lib/supabase/config';

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
  const domain = getSharedCookieDomain(hostname);

  return createBrowserClient(url, anonKey, {
    cookieOptions: {
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      ...(domain ? { domain } : {}),
    },
  });
}
