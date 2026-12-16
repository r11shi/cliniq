const BASE = process.env.NEXT_PUBLIC_API_BASE || "";

export async function api(path, { method = "GET", body, form } = {}) {
  const init = { method, headers: {} };
  if (form) init.body = form;
  else if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${BASE}/api${path}`, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.detail || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const pct = (p) => (p < 0.01 ? "<1%" : `${Math.round(p * 100)}%`);
