export interface JsonFetchResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T;
}

/** Performs a JSON fetch request returning HTTP status + parsed payload without throwing on non-2xx. */
export async function fetchJson<T = Record<string, unknown>>(
  url: string,
  init?: RequestInit
): Promise<JsonFetchResult<T>> {
  const res = await fetch(url, init);
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

export async function postJson<T = Record<string, unknown>>(
  url: string,
  body: unknown,
  method: "POST" | "PUT" | "PATCH" | "DELETE" = "POST"
): Promise<JsonFetchResult<T>> {
  return fetchJson<T>(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function uploadFormData<T = Record<string, unknown>>(
  url: string,
  formData: FormData,
  method: "POST" | "PUT" = "POST"
): Promise<JsonFetchResult<T>> {
  return fetchJson<T>(url, { method, body: formData });
}
