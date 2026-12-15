import { legacyMohitToRoot } from '../routes';

const INTERNAL_ORIGIN = 'https://smoochpage.local';

/**
 * Validates that a user-supplied redirect/back path is a strictly safe
 * single-slash relative internal route. Rejects protocol-relative URLs (//),
 * absolute URLs, schemes (javascript:, data:, etc.), backslashes, control
 * characters, and malformed encodings.
 */
function hasControlOrBackslash(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f || code === 0x5c) {
      return true;
    }
  }
  return false;
}

export function safeInternalPath(
  raw: string | null | undefined,
  fallback = '/'
): string {
  if (typeof raw !== 'string') return fallback;

  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  // Reject ASCII control characters, backslashes, and encoded backslashes/CR/LF/NUL
  if (hasControlOrBackslash(trimmed) || /%5c|%00|%0a|%0d/i.test(trimmed)) {
    return fallback;
  }

  // Must start with a single '/' and never '//' or '/\'
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }

  // Reject any scheme colon before the first path separator after root
  const pathOnly = trimmed.split(/[?#]/, 1)[0];
  if (pathOnly.includes(':')) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, INTERNAL_ORIGIN);
    if (
      parsed.origin !== INTERNAL_ORIGIN ||
      !parsed.pathname.startsWith('/') ||
      parsed.pathname.startsWith('//')
    ) {
      return fallback;
    }
    // Legacy storefront prefix: /mohit/... → root equivalent (e.g. next=/mohit/create/x → /create/x)
    const pathname = legacyMohitToRoot(parsed.pathname) ?? parsed.pathname;
    return `${pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
