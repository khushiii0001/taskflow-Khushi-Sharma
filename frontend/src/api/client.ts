import { AUTH_STORAGE_KEY, handleUnauthorized } from "@/store/auth";

const baseUrl = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";

export class ApiError extends Error {
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth, headers: initHeaders, ...rest } = options;
  const headers = new Headers(initHeaders);

  if (!skipAuth) {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as { token?: string };
        if (parsed.token) {
          headers.set("Authorization", `Bearer ${parsed.token}`);
        }
      } catch {
        /* ignore */
      }
    }
  }

  if (!headers.has("Content-Type") && rest.body && !(rest.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const url = path.startsWith("http") ? path : `${baseUrl}${path}`;
  const res = await fetch(url, { ...rest, headers });

  if (res.status === 401 && !skipAuth) {
    handleUnauthorized();
    throw new ApiError("unauthorized", 401);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const raw = await res.text();

  if (!res.ok) {
    const { msg, fields } = parseErrorPayload(raw, res.status, res.statusText);
    throw new ApiError(msg, res.status, fields);
  }

  if (!raw.trim()) {
    return undefined as T;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new ApiError("Invalid JSON response from server", res.status);
  }
}

function parseErrorPayload(
  raw: string,
  status: number,
  statusText: string,
): { msg: string; fields?: Record<string, string> } {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const j = JSON.parse(trimmed) as {
        error?: string;
        fields?: Record<string, string>;
      };
      const msg =
        typeof j.error === "string" && j.error.length > 0
          ? j.error
          : statusText || `HTTP ${status}`;
      const fields =
        j.fields && typeof j.fields === "object" && j.fields !== null
          ? (j.fields as Record<string, string>)
          : undefined;
      return { msg, fields };
    } catch {
      return { msg: trimmed.slice(0, 400) || statusText || `HTTP ${status}` };
    }
  }
  if (trimmed) {
    return { msg: trimmed.slice(0, 400) };
  }
  return { msg: statusText || `HTTP ${status}` };
}
