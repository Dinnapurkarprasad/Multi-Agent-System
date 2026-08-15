// Must be NEXT_PUBLIC_* — this runs in the browser, and Next.js only inlines
// variables with that prefix into client bundles.
export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type User = {
  id: string;
  email: string;
  name: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type ReportStatus = "pending" | "running" | "done" | "failed";

export type ReportSummary = {
  id: string;
  topic: string;
  status: ReportStatus;
  created_at: string;
  completed_at: string | null;
};

export type ReportDetail = ReportSummary & {
  content_md: string | null;
  error: string | null;
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    // Without this the session cookie is never sent and every call 401s.
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...init,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(res.status, body?.detail ?? `Request failed (${res.status})`);
  }

  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  register: (email: string, password: string, name?: string) =>
    request<{ message: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name: name || null }),
    }),

  login: (email: string, password: string) =>
    request<{ message: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request<void>("/auth/logout", { method: "POST" }),

  me: () => request<User>("/auth/me"),

  listReports: () => request<ReportSummary[]>("/reports"),

  getReport: (id: string) => request<ReportDetail>(`/reports/${id}`),

  createReport: (topic: string) =>
    request<ReportSummary>("/reports", {
      method: "POST",
      body: JSON.stringify({ topic }),
    }),

  deleteReport: (id: string) =>
    request<void>(`/reports/${id}`, { method: "DELETE" }),
};
