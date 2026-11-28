const BASE = import.meta.env.VITE_API_URL ?? "";
const KEY = "bussaathi.token";

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: { path: string; message: string }[]) { super(message); }
}

export const getToken = () => { try { return localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY); } catch { return null; } };
export const setToken = (token: string, remember: boolean) => {
  clearToken();
  try { (remember ? localStorage : sessionStorage).setItem(KEY, token); } catch { /* storage unavailable */ }
};
export const clearToken = () => { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch { /* ignore */ } };

export async function request<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: opts.method ?? "GET",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the BusSaathi server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data?.error?.message ?? "Request failed", data?.error?.details);
  return data as T;
}
