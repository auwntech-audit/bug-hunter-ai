import { BaseAgent, AgentContext } from "./BaseAgent";
import { query } from "../config/database";

export class ReportAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super("ReportAgent", context);
  }

  async execute(input?: Record<string, unknown>): Promise<Record<string, unknown>> {
    const runId = await this.createRun();
    try {
      this.log("Generating bug bounty reports...");

      const repoResult = await query("SELECT * FROM repositories WHERE id=$1", [
        this.context.repositoryId,
      ]);
      const repo = repoResult.rows[0];
      if (!repo) throw new Error("Repository not found");

      const findingsResult = await query(
        `SELECT * FROM findings
         WHERE repository_id=$1 AND status='confirmed' AND is_duplicate=false
         ORDER BY
           CASE severity
             WHEN 'critical' THEN 1
             WHEN 'high' THEN 2
             WHEN 'medium' THEN 3
             WHEN 'low' THEN 4
             ELSE 5
           END`,
        [this.context.repositoryId]
      );
      const findings = findingsResult.rows;

      const reports: number[] = [];

      for (const finding of findings) {
        const reportPrompt = `You are an expert bug bounty hunter. Write a professional, detailed bug report for the following vulnerability found in a smart contract audit.

Repository: ${repo.full_name}
Title: ${finding.title}
Severity: ${finding.severity}
Category: ${finding.category}
File: ${finding.file_path || "N/A"}
Line: ${finding.line_number || "N/A"}
Tool: ${finding.tool}
Description: ${finding.description}
Code Snippet:
${finding.code_snippet || "N/A"}
Triage Verdict: ${finding.triage_verdict}

Write a complete bug bounty report with the following sections:
# ${finding.title}

## Summary
[Brief description of the vulnerability]

## Vulnerability Details
[Detailed technical explanation]

## Impact
[What can an attacker do? What are the consequences?]

## Proof of Concept
[Step-by-step reproduction steps or code example]

## Recommended Fix
[Specific remediation advice with code example if applicable]

## References
[Relevant SWC IDs, EIPs, or security references]

Write in professional bug bounty report style. Be specific and technical.`;

        const reportContent = await this.think([{ role: "user", content: reportPrompt }]);

        const reportResult = await query(
          `INSERT INTO reports (repository_id, finding_id, user_id, title, content, format, status)
           VALUES ($1,$2,$3,$4,$5,'markdown','ready') RETURNING id`,
          [
            this.context.repositoryId,
            finding.id,
            this.context.userId,
            `[${finding.severity?.toUpperCase()}] ${finding.title}`,
            reportContent,
          ]
        );

        reports.push(reportResult.rows[0].id);
        this.log(`Generated report for finding: ${finding.title}`);
      }

      const summaryPrompt = findings.length > 0
        ? `Write an executive summary for a smart contract security audit of ${repo.full_name}.

Total findings: ${findings.length}
Critical: ${findings.filter((f) => f.severity === "critical").length}
High: ${findings.filter((f) => f.severity === "high").length}
Medium: ${findings.filter((f) => f.severity === "medium").length}
Low: ${findings.filter((f) => f.severity === "low").length}

Findings:
${findings.map((f) => `- [${f.severity}] ${f.title}`).join("\n")}

Write a 2-3 paragraph executive summary suitable for a bug bounty submission or audit report.`
        : `Write a clean audit report noting no confirmed vulnerabilities found for ${repo.full_name}.`;

      const executiveSummary = await this.think([{ role: "user", content: summaryPrompt }]);

      const summaryResult = await query(
        `INSERT INTO reports (repository_id, user_id, title, content, format, status)
         VALUES ($1,$2,$3,$4,'markdown','ready') RETURNING id`,
        [
          this.context.repositoryId,
          this.context.userId,
          `Executive Summary - ${repo.name} Security Audit`,
          executiveSummary,
        ]
      );
      reports.unshift(summaryResult.rows[0].id);

      const output = {
        reportsGenerated: reports.length,
        reportIds: reports,
        findingsReported: findings.length,
      };

      await this.updateRun(runId, "completed", output);
      this.log("Report generation completed.");
      return output;
    } catch (err) {
      const error = (err as Error).message;
      await this.updateRun(runId, "failed", undefined, error);
      throw err;
    }
  }
}
