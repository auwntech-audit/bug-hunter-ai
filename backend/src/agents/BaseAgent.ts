import { query } from "../config/database";
import { callAI, AIProviderType, AIMessage } from "../services/ai";

export interface AgentContext {
  repositoryId: number;
  userId: number;
  provider: AIProviderType;
  model?: string;
  runId?: number;
}

export abstract class BaseAgent {
  protected context: AgentContext;
  protected name: string;

  constructor(name: string, context: AgentContext) {
    this.name = name;
    this.context = context;
  }

  protected async log(message: string) {
    console.log(`[${this.name}] ${message}`);
  }

  protected async createRun(): Promise<number> {
    const result = await query(
      `INSERT INTO agent_runs (repository_id, user_id, agent_type, status, started_at)
       VALUES ($1, $2, $3, 'running', NOW()) RETURNING id`,
      [this.context.repositoryId, this.context.userId, this.name]
    );
    return result.rows[0].id;
  }

  protected async updateRun(
    runId: number,
    status: string,
    output?: Record<string, unknown>,
    error?: string
  ) {
    await query(
      `UPDATE agent_runs SET status=$1, output=$2, error=$3, completed_at=NOW()
       WHERE id=$4`,
      [status, output ? JSON.stringify(output) : null, error || null, runId]
    );
  }

  protected async think(messages: AIMessage[]): Promise<string> {
    const response = await callAI(this.context.provider, messages, this.context.model);
    return response.content;
  }

  protected async saveTrace(
    tool: string,
    command: string,
    stdout: string,
    stderr: string,
    exitCode: number,
    duration: number,
    findingId?: number
  ) {
    await query(
      `INSERT INTO traces (repository_id, finding_id, tool, command, stdout, stderr, exit_code, duration)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        this.context.repositoryId,
        findingId || null,
        tool,
        command,
        stdout,
        stderr,
        exitCode,
        duration,
      ]
    );
  }

  protected async saveFinding(finding: {
    title: string;
    description: string;
    severity: string;
    category: string;
    filePath?: string;
    lineNumber?: number;
    codeSnippet?: string;
    tool: string;
  }): Promise<number> {
    const result = await query(
      `INSERT INTO findings (repository_id, user_id, title, description, severity, category, file_path, line_number, code_snippet, tool)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [
        this.context.repositoryId,
        this.context.userId,
        finding.title,
        finding.description,
        finding.severity,
        finding.category,
        finding.filePath || null,
        finding.lineNumber || null,
        finding.codeSnippet || null,
        finding.tool,
      ]
    );
    return result.rows[0].id;
  }

  abstract execute(input?: Record<string, unknown>): Promise<Record<string, unknown>>;
}
