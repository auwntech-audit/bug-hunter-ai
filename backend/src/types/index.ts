export interface User {
  id: number;
  github_id: string;
  username: string;
  email: string | null;
  avatar_url: string | null;
  access_token: string;
  created_at: Date;
  updated_at: Date;
}

export interface Repository {
  id: number;
  user_id: number;
  github_id: string | null;
  name: string;
  full_name: string;
  url: string;
  clone_url: string;
  description: string | null;
  language: string | null;
  is_forked: boolean;
  local_path: string | null;
  status: "pending" | "cloning" | "ready" | "error";
  created_at: Date;
  updated_at: Date;
}

export interface Finding {
  id: number;
  repository_id: number;
  user_id: number;
  title: string;
  description: string | null;
  severity: "critical" | "high" | "medium" | "low" | "informational" | null;
  category: string | null;
  file_path: string | null;
  line_number: number | null;
  code_snippet: string | null;
  tool: string | null;
  status: "open" | "confirmed" | "duplicate" | "false_positive" | "resolved";
  is_duplicate: boolean;
  duplicate_of: number | null;
  triage_verdict: string | null;
  created_at: Date;
  updated_at: Date;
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
  created_at: Date;
}

export interface Report {
  id: number;
  repository_id: number;
  finding_id: number | null;
  user_id: number;
  title: string;
  content: string;
  format: "markdown" | "html" | "json";
  status: "draft" | "ready" | "submitted";
  submitted_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface AgentRun {
  id: number;
  repository_id: number;
  user_id: number;
  agent_type: string;
  status: "pending" | "running" | "completed" | "failed";
  input: Record<string, unknown> | null;
  output: Record<string, unknown> | null;
  error: string | null;
  started_at: Date | null;
  completed_at: Date | null;
  created_at: Date;
}

export interface AIProvider {
  type: "gemini" | "groq" | "openrouter";
  model: string;
}

export interface AgentConfig {
  provider: AIProvider;
  repositoryId: number;
  userId: number;
}

export interface SandboxCommand {
  command: string;
  cwd?: string;
  timeout?: number;
}

export interface SandboxResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  duration: number;
}

declare global {
  namespace Express {
    interface User {
      id: number;
      github_id: string;
      username: string;
      email: string | null;
      avatar_url: string | null;
      access_token: string;
    }
  }
}
