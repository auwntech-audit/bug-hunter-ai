const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

export type ApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

async function fetchApi<T>(
  path: string,
  method: ApiMethod = "GET",
  body?: unknown
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(data.error || `API error: ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => fetchApi<T>(path, "GET"),
  post: <T>(path: string, body?: unknown) => fetchApi<T>(path, "POST", body),
  patch: <T>(path: string, body?: unknown) => fetchApi<T>(path, "PATCH", body),
  delete: <T>(path: string) => fetchApi<T>(path, "DELETE"),

  auth: {
    me: () => api.get<{ id: number; username: string; email: string; avatar_url: string; github_id: string }>("/api/auth/me"),
    logout: () => api.post("/api/auth/logout"),
  },

  repos: {
    list: () => api.get<Repository[]>("/api/repositories"),
    get: (id: number) => api.get<Repository>(`/api/repositories/${id}`),
    github: (page?: number) => api.get<GithubRepo[]>(`/api/repositories/github?page=${page || 1}`),
    search: (q: string) => api.get<{ items: GithubRepo[] }>(`/api/repositories/search?q=${encodeURIComponent(q)}`),
    import: (owner: string, repo: string) => api.post<Repository>("/api/repositories/import", { owner, repo }),
    fork: (owner: string, repo: string) => api.post<Repository>("/api/repositories/fork", { owner, repo }),
    files: (id: number, path = "") => api.get<unknown>(`/api/repositories/${id}/files?path=${path}`),
    delete: (id: number) => api.delete(`/api/repositories/${id}`),
  },

  findings: {
    list: (params?: { repository_id?: number; severity?: string; status?: string; page?: number }) => {
      const qs = new URLSearchParams();
      if (params?.repository_id) qs.set("repository_id", String(params.repository_id));
      if (params?.severity) qs.set("severity", params.severity);
      if (params?.status) qs.set("status", params.status);
      if (params?.page) qs.set("page", String(params.page));
      return api.get<Finding[]>(`/api/findings?${qs}`);
    },
    stats: () => api.get<FindingStats>("/api/findings/stats"),
    get: (id: number) => api.get<Finding>(`/api/findings/${id}`),
    update: (id: number, data: Partial<Finding>) => api.patch<Finding>(`/api/findings/${id}`, data),
    delete: (id: number) => api.delete(`/api/findings/${id}`),
  },

  traces: {
    list: (params?: { repository_id?: number; tool?: string }) => {
      const qs = new URLSearchParams();
      if (params?.repository_id) qs.set("repository_id", String(params.repository_id));
      if (params?.tool) qs.set("tool", params.tool);
      return api.get<Trace[]>(`/api/traces?${qs}`);
    },
    get: (id: number) => api.get<Trace>(`/api/traces/${id}`),
  },

  reports: {
    list: (repositoryId?: number) => {
      const qs = repositoryId ? `?repository_id=${repositoryId}` : "";
      return api.get<Report[]>(`/api/reports${qs}`);
    },
    get: (id: number) => api.get<Report>(`/api/reports/${id}`),
    submit: (id: number, data: { platform: string; notes?: string }) =>
      api.post<{ success: boolean; pr_url?: string }>(`/api/reports/${id}/submit`, data),
    delete: (id: number) => api.delete(`/api/reports/${id}`),
  },

  agents: {
    run: (data: { agent_type: string; repository_id: number; provider?: string; model?: string }) =>
      api.post<Record<string, unknown>>("/api/agents/run", data),
    runs: (repositoryId?: number) => {
      const qs = repositoryId ? `?repository_id=${repositoryId}` : "";
      return api.get<AgentRun[]>(`/api/agents/runs${qs}`);
    },
    providers: () => api.get<{ provider: string; available: boolean }[]>("/api/agents/providers"),
  },

  sandbox: {
    execute: (repository_id: number, command: string) =>
      api.post<SandboxResult>("/api/sandbox/execute", { repository_id, command }),
    forgeBuild: (repoId: number) => api.post<SandboxResult>(`/api/sandbox/forge-build/${repoId}`),
    forgeTest: (repoId: number) => api.post<SandboxResult>(`/api/sandbox/forge-test/${repoId}`),
    slither: (repoId: number) => api.post<SandboxResult>(`/api/sandbox/slither/${repoId}`),
    semgrep: (repoId: number) => api.post<SandboxResult>(`/api/sandbox/semgrep/${repoId}`),
    files: (repoId: number) => api.get<string[]>(`/api/sandbox/files/${repoId}`),
    readFile: (repoId: number, path: string) =>
      api.get<{ content: string; path: string }>(`/api/sandbox/file/${repoId}?path=${encodeURIComponent(path)}`),
  },

  triage: {
    list: (repositoryId?: number) => {
      const qs = repositoryId ? `?repository_id=${repositoryId}` : "";
      return api.get<Finding[]>(`/api/triage${qs}`);
    },
    verdict: (id: number, data: { verdict: string; severity?: string; notes?: string }) =>
      api.post<Finding>(`/api/triage/${id}/verdict`, data),
    summary: (repoId: number) => api.get<TriageSummary>(`/api/triage/summary/${repoId}`),
  },
};

export interface Repository {
  id: number;
  user_id: number;
  github_id: string;
  name: string;
  full_name: string;
  url: string;
  clone_url: string;
  description: string | null;
  language: string | null;
  is_forked: boolean;
  local_path: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  clone_url: string;
  description: string | null;
  language: string | null;
  fork: boolean;
  stargazers_count: number;
  owner: { login: string; avatar_url: string };
}

export interface Finding {
  id: number;
  repository_id: number;
  user_id: number;
  title: string;
  description: string | null;
  severity: string | null;
  category: string | null;
  file_path: string | null;
  line_number: number | null;
  code_snippet: string | null;
  tool: string | null;
  status: string;
  is_duplicate: boolean;
  duplicate_of: number | null;
  triage_verdict: string | null;
  created_at: string;
  updated_at: string;
  repo_name?: string;
}

export interface FindingStats {
  total: string;
  critical: string;
  high: string;
  medium: string;
  low: string;
  confirmed: string;
  open: string;
  duplicates: string;
}

export interface Trace {
  id: number;
  repository_id: number;
  finding_id: number | null;
  tool: string;
  command: string;
  stdout: string | null;
  stderr: string | null;
  exit_code: number | null;
  duration: number | null;
  created_at: string;
  repo_name?: string;
}

export interface Report {
  id: number;
  repository_id: number;
  finding_id: number | null;
  user_id: number;
  title: string;
  content: string;
  format: string;
  status: string;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
  repo_name?: string;
  repo_full_name?: string;
  finding_title?: string;
  finding_severity?: string;
}

export interface AgentRun {
  id: number;
  repository_id: number;
  user_id: number;
  agent_type: string;
  status: string;
  input: Record<string, unknown> | null;
  output: Record<string, unknown> | null;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  repo_name?: string;
}

export interface SandboxResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  duration: number;
}

export interface TriageSummary {
  total: string;
  pending_triage: string;
  confirmed: string;
  false_positives: string;
  duplicates: string;
  critical: string;
  high: string;
  medium: string;
  low: string;
}
