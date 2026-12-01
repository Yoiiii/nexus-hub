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

/**
 * Validates a post-login `next` redirect target to prevent Open Redirect attacks.
 * Allows:
 *  1. Internal relative paths (e.g. "/integrations", "/admin")
 *  2. Full URLs whose host matches the configured shared root domain (e.g. "https://ledger.yourdomain.com")
 *  3. Localhost URLs in development (e.g. "http://localhost:3001")
 */
export function resolveSafeRedirectTarget(rawNext: string | null | undefined): string {
  if (!rawNext) return '/';
  const trimmed = rawNext.trim();
  if (!trimmed) return '/';

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '/';
    }
    const host = parsed.hostname.toLowerCase();

    if (
      process.env.NODE_ENV !== 'production' &&
      (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost'))
    ) {
      return parsed.toString();
    }

    const configured = process.env.NEXT_PUBLIC_COOKIE_DOMAIN?.trim();
    if (configured) {
      const bareRoot = configured.replace(/^\./, '').toLowerCase();
      if (host === bareRoot || host.endsWith(`.${bareRoot}`)) {
        return parsed.toString();
      }
    }
  } catch {
    return '/';
  }

  return '/';
}
