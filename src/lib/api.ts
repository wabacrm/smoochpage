import { getFirebaseAuth } from './firebase';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'api_error') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean | 'optional';
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  // Local end-to-end harness only. VITE_E2E_AUTH is never set for production builds, so this branch is
  // removed at build time (tests/template_package_frontend_test.mjs checks the production bundle).
  if (import.meta.env?.VITE_E2E_AUTH === '1') {
    const e2eToken = sessionStorage.getItem('smooch_e2e_token');
    if (e2eToken) return e2eToken;
  }
  const auth = getFirebaseAuth();
  if (auth && typeof (auth as { authStateReady?: () => Promise<void> }).authStateReady === 'function') {
    try {
      await (auth as { authStateReady: () => Promise<void> }).authStateReady();
    } catch {
      // proceed with currentUser
    }
  }
  const user = auth?.currentUser;
  if (!user) {
    return null;
  }
  return user.getIdToken(forceRefresh);
}

export async function apiRequest<T = Record<string, unknown>>(
  url: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { method = 'GET', body, auth = true, headers = {}, timeoutMs = 25000 } = options;

  let token: string | null = null;
  if (auth === true || auth === 'optional') {
    token = await getFreshIdToken(false);
    if (auth === true && !token) {
      throw new ApiError(401, 'Please sign in to continue.', 'missing_token');
    }
  }

  const executeFetch = async (bearerToken: string | null): Promise<Response> => {
    const reqHeaders: Record<string, string> = { ...headers };
    const hasContentType = Object.keys(reqHeaders).some((k) => k.toLowerCase() === 'content-type');
    if (body !== undefined && !hasContentType) {
      reqHeaders['Content-Type'] = 'application/json';
    }
    if (bearerToken) {
      reqHeaders['Authorization'] = `Bearer ${bearerToken}`;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      return await fetch(url, {
        method,
        headers: reqHeaders,
        body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
        ...(controller ? { signal: controller.signal } : {}),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ApiError(0, 'Request timed out. Please check your connection and try again.', 'timeout');
      }
      throw err;
    } finally {
      if (timeoutId !== null) clearTimeout(timeoutId);
    }
  };

  let res = await executeFetch(token);

  // Retry once with force-refreshed Firebase ID token if session token just expired
  if (res.status === 401 && auth === true) {
    const refreshed = await getFreshIdToken(true);
    if (refreshed && refreshed !== token) {
      res = await executeFetch(refreshed);
    }
  }

  let data: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  }

  const obj = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  if (!res.ok || (obj && obj.ok === false)) {
    const message =
      (obj && typeof obj.error === 'string' && obj.error) ||
      `Request failed with status ${res.status}`;
    const code = (obj && typeof obj.code === 'string' && obj.code) || 'api_error';
    throw new ApiError(res.status, message, code);
  }

  return (data ?? {}) as T;
}
