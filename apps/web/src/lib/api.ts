import { API_URL } from "./utils";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("bizyetu_token");
}

export async function apiFetch(path: string, opts: RequestInit = {}) {
  const token = getToken();
  const headers: Record<string,string> = { "Content-Type": "application/json", ...(opts.headers as any) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, { ...opts, headers });
  if (!res.ok) {
    const body = await res.json().catch(()=>({}));
    throw new Error(body.error ? JSON.stringify(body.error) : `HTTP ${res.status}`);
  }
  return res.json();
}

export function setToken(token: string) {
  localStorage.setItem("bizyetu_token", token);
}
export function clearToken() {
  localStorage.removeItem("bizyetu_token");
}
export function authHeaders() {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}
