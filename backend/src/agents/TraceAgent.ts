import { BaseAgent, AgentContext } from "./BaseAgent";
import { query } from "../config/database";
import { runSlither, runSemgrep } from "../services/sandbox";

export class TraceAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super("TraceAgent", context);
  }

  private parseSlitherOutput(output: string): Array<{ title: string; description: string; severity: string; file?: string; line?: number }> {
    const findings: Array<{ title: string; description: string; severity: string; file?: string; line?: number }> = [];
    try {
      const jsonStart = output.indexOf("{");
      if (jsonStart !== -1) {
        const jsonStr = output.substring(jsonStart);
        const data = JSON.parse(jsonStr);
        if (data.results?.detectors) {
          for (const d of data.results.detectors) {
            findings.push({
              title: d.check || "Slither Finding",
              description: d.description || "",
              severity: this.mapSlitherImpact(d.impact),
              file: d.elements?.[0]?.source_mapping?.filename,
              line: d.elements?.[0]?.source_mapping?.start_line,
            });
          }
        }
      }
    } catch {
      const lines = output.split("\n");
      for (const line of lines) {
        if (line.includes("Impact:") || line.includes("Severity:")) {
          findings.push({
            title: "Slither Static Analysis Finding",
            description: line,
            severity: "medium",
          });
        }
      }
    }
    return findings;
  }

  private mapSlitherImpact(impact: string): string {
    const map: Record<string, string> = {
      High: "high",
      Medium: "medium",
      Low: "low",
      Informational: "informational",
      Optimization: "informational",
    };
    return map[impact] || "medium";
  }

  private parseSemgrepOutput(output: string): Array<{ title: string; description: string; severity: string; file?: string; line?: number; snippet?: string }> {
    const findings: Array<{ title: string; description: string; severity: string; file?: string; line?: number; snippet?: string }> = [];
    try {
      const data = JSON.parse(output);
      if (data.results) {
        for (const r of data.results) {
          findings.push({
            title: r.check_id || "Semgrep Finding",
            description: r.extra?.message || r.message || "",
            severity: r.extra?.severity?.toLowerCase() || "medium",
            file: r.path,
            line: r.start?.line,
            snippet: r.extra?.lines,
          });
        }
      }
    } catch {}
    return findings;
  }

  async execute(input?: Record<string, unknown>): Promise<Record<string, unknown>> {
    const runId = await this.createRun();
    try {
      this.log("Starting static analysis traces...");

      const repoResult = await query("SELECT * FROM repositories WHERE id=$1", [
        this.context.repositoryId,
      ]);
      const repo = repoResult.rows[0];
      if (!repo?.local_path) throw new Error("Repository not cloned yet");

      this.log("Running Slither...");
      const slitherResult = await runSlither(repo.local_path);
      await this.saveTrace(
        "slither",
        "slither . --json /tmp/slither-output.json",
        slitherResult.stdout,
        slitherResult.stderr,
        slitherResult.exitCode,
        slitherResult.duration
      );
      const slitherFindings = this.parseSlitherOutput(slitherResult.stdout);

      this.log("Running Semgrep...");
      const semgrepResult = await runSemgrep(repo.local_path);
      await this.saveTrace(
        "semgrep",
        "semgrep --config=auto --json",
        semgrepResult.stdout,
        semgrepResult.stderr,
        semgrepResult.exitCode,
        semgrepResult.duration
      );
      const semgrepFindings = this.parseSemgrepOutput(semgrepResult.stdout);

      for (const f of slitherFindings) {
        await this.saveFinding({
          title: f.title,
          description: f.description,
          severity: f.severity,
          category: "static-analysis",
          filePath: f.file,
          lineNumber: f.line,
          tool: "slither",
        });
      }

      for (const f of semgrepFindings) {
        await this.saveFinding({
          title: f.title,
          description: f.description,
          severity: f.severity,
          category: "static-analysis",
          filePath: f.file,
          lineNumber: f.line,
          codeSnippet: f.snippet,
          tool: "semgrep",
        });
      }

      const output = {
        slitherFindings: slitherFindings.length,
        semgrepFindings: semgrepFindings.length,
        totalFindings: slitherFindings.length + semgrepFindings.length,
        slitherOutput: slitherResult.stdout,
        semgrepOutput: semgrepResult.stdout,
      };

      await this.updateRun(runId, "completed", output);
      this.log("Trace analysis completed.");
      return output;
    } catch (err) {
      const error = (err as Error).message;
      await this.updateRun(runId, "failed", undefined, error);
      throw err;
    }
  }
}
