const BASE = process.env.NEXT_PUBLIC_API_BASE || "";
const TOKEN = "cliniq-token";
const USER = "cliniq-user";

export const auth = {
  token: () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN)),
  user: () => (typeof window === "undefined" ? null : JSON.parse(localStorage.getItem(USER) || "null")),
  save: ({ token, user }) => {
    localStorage.setItem(TOKEN, token);
    localStorage.setItem(USER, JSON.stringify(user));
    window.dispatchEvent(new Event("cliniq-auth"));
  },
  clear: () => {
    localStorage.removeItem(TOKEN);
    localStorage.removeItem(USER);
    window.dispatchEvent(new Event("cliniq-auth"));
  },
};

export async function api(path, { method = "GET", body, form } = {}) {
  const init = { method, headers: {} };
  if (form) init.body = form;
  else if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers["Content-Type"] = "application/json";
  }
  const token = auth.token();
  if (token) init.headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}/api${path}`, init);
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token && path.startsWith("/auth/me")) auth.clear();
  if (!res.ok) {
    const error = new Error(typeof data.detail === "string" ? data.detail : data.detail?.[0]?.msg || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const pct = (p) => (p < 0.01 ? "<1%" : `${Math.round(p * 100)}%`);
