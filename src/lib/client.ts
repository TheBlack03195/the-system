export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(path, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (r.status === 401) { location.href = "/login"; throw new Error("unauthorized"); }
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Request failed");
  return j;
}
