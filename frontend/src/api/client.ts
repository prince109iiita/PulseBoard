export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: Record<string, string[] | undefined>,
  ) {
    super(message);
  }
}

// Small wrapper around fetch. credentials: "include" sends the httpOnly auth cookie automatically.
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const hasBody = options.body !== undefined;
  const res = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    credentials: "include",
    headers: hasBody ? { "Content-Type": "application/json" } : undefined,
    body: hasBody ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Something went wrong", data.details);
  return data as T;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError && err.details) {
    const first = Object.values(err.details).find((messages) => messages?.length);
    if (first) return first[0];
  }
  return err instanceof Error ? err.message : "Something went wrong";
}
