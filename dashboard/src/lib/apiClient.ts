/**
 * Browser API client for production mode: session cookie + CSRF
 * synchroniser token (fetched once, refreshed on a 403).
 */

let csrfToken: string | null = null;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function fetchCsrf(): Promise<string> {
  const res = await fetch("/api/auth/csrf", { credentials: "same-origin" });
  if (!res.ok) throw new ApiError(res.status, "Could not obtain a CSRF token.");
  const data = (await res.json()) as { csrfToken: string };
  csrfToken = data.csrfToken;
  return csrfToken;
}

export function clearCsrf(): void {
  csrfToken = null;
}

export async function apiFetch<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = opts.method ?? "GET";
  const doFetch = async (): Promise<Response> => {
    const headers: Record<string, string> = {};
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    if (method !== "GET") {
      if (!csrfToken) {
        // Pre-auth requests (sign-in, invite acceptance) have no session
        // to bind a token to — the CSRF endpoint 401s and those routes
        // do not require a token. Authenticated mutations always get one.
        try { await fetchCsrf(); } catch { /* no session yet */ }
      }
      if (csrfToken) headers["x-csrf-token"] = csrfToken;
    }
    return fetch(path, {
      method,
      credentials: "same-origin",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  };
  let res = await doFetch();
  if (res.status === 403 && method !== "GET") {
    // Possibly a stale CSRF token (session rotated) — refresh once.
    const text = await res.clone().text();
    if (text.includes("CSRF")) {
      csrfToken = null;
      await fetchCsrf();
      res = await doFetch();
    }
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Request failed (${res.status}).`);
  return data as T;
}
