import type { CookieOptions } from '@supabase/ssr';

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      !url.includes('your-project-ref') &&
      !key.includes('your-supabase-anon-key')
  );
}

/**
 * Returns the configured shared root domain (e.g. ".yourdomain.com")
 * for same-domain Supabase Auth Cookie sharing across subdomains.
 * Automatically ignored on localhost so local development works seamlessly.
 */
export function getSharedCookieDomain(hostname?: string): string | undefined {
  const configured = process.env.NEXT_PUBLIC_COOKIE_DOMAIN?.trim();
  if (!configured) return undefined;

  if (hostname) {
    const cleanHost = hostname.split(':')[0].toLowerCase();
    if (cleanHost === 'localhost' || cleanHost === '127.0.0.1' || cleanHost.endsWith('.localhost')) {
      return undefined;
    }
    const bareRoot = configured.replace(/^\./, '').toLowerCase();
    if (cleanHost !== bareRoot && !cleanHost.endsWith(`.${bareRoot}`)) {
      return undefined;
    }
  }

  return configured;
}

export function buildSharedCookieOptions(
  base: CookieOptions | undefined,
  hostname?: string
): CookieOptions {
  const domain = getSharedCookieDomain(hostname);
  const isProd = process.env.NODE_ENV === 'production';

  return {
    ...base,
    path: '/',
    sameSite: base?.sameSite ?? 'lax',
    secure: isProd ? true : base?.secure,
    ...(domain ? { domain } : {}),
  };
}
