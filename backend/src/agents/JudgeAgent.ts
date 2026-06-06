import { BaseAgent, AgentContext } from "./BaseAgent";
import { query } from "../config/database";

export class JudgeAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super("JudgeAgent", context);
  }

  private async detectDuplicates(findings: Array<{ id: number; title: string; description: string; severity: string }>) {
    const duplicates: Map<number, number> = new Map();

    for (let i = 0; i < findings.length; i++) {
      if (duplicates.has(findings[i].id)) continue;

      for (let j = i + 1; j < findings.length; j++) {
        if (duplicates.has(findings[j].id)) continue;

        const titleSimilarity = this.similarity(findings[i].title, findings[j].title);
        const descSimilarity = this.similarity(
          findings[i].description || "",
          findings[j].description || ""
        );

        if (titleSimilarity > 0.8 || descSimilarity > 0.85) {
          duplicates.set(findings[j].id, findings[i].id);
        }
      }
    }

    return duplicates;
  }

  private similarity(a: string, b: string): number {
    const setA = new Set(a.toLowerCase().split(/\s+/));
    const setB = new Set(b.toLowerCase().split(/\s+/));
    const intersection = new Set([...setA].filter((x) => setB.has(x)));
    const union = new Set([...setA, ...setB]);
    return intersection.size / union.size;
  }

  async execute(input?: Record<string, unknown>): Promise<Record<string, unknown>> {
    const runId = await this.createRun();
    try {
      this.log("Starting triage and judgment...");

      const findingsResult = await query(
        "SELECT * FROM findings WHERE repository_id=$1 AND is_duplicate=false ORDER BY created_at",
        [this.context.repositoryId]
      );
      const findings = findingsResult.rows;

      if (findings.length === 0) {
        const output = { message: "No findings to judge", triaged: 0 };
        await this.updateRun(runId, "completed", output);
        return output;
      }

      const duplicates = await this.detectDuplicates(findings);
      for (const [dupId, origId] of duplicates) {
        await query(
          "UPDATE findings SET is_duplicate=true, duplicate_of=$1, status='duplicate' WHERE id=$2",
          [origId, dupId]
        );
      }

      const uniqueFindings = findings.filter((f) => !duplicates.has(f.id));

      const analysisPrompt = `You are a smart contract security expert. Analyze these vulnerability findings and provide triage verdicts.

Findings:
${uniqueFindings
  .map(
    (f, i) => `
${i + 1}. [${f.severity?.toUpperCase() || "UNKNOWN"}] ${f.title}
   Tool: ${f.tool || "unknown"}
   File: ${f.file_path || "N/A"}
   Description: ${(f.description || "").substring(0, 300)}
`
  )
  .join("\n")}

For each finding, provide:
- Verdict: CONFIRMED | FALSE_POSITIVE | NEEDS_REVIEW
- Final Severity: critical | high | medium | low | informational
- Reasoning (1-2 sentences)
- Exploitability: YES | NO | CONDITIONAL

Return as JSON array:
\`\`\`json
[{
  "index": 1,
  "verdict": "CONFIRMED",
  "finalSeverity": "high",
  "reasoning": "...",
  "exploitability": "YES"
}]
\`\`\``;

      const analysis = await this.think([{ role: "user", content: analysisPrompt }]);

      const verdicts: Array<{ index: number; verdict: string; finalSeverity: string; reasoning: string; exploitability: string }> = [];
      const jsonMatch = analysis.match(/```json\n([\s\S]*?)\n```/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[1]);
          verdicts.push(...parsed);
        } catch {}
      }

      for (const verdict of verdicts) {
        const finding = uniqueFindings[verdict.index - 1];
        if (!finding) continue;

        const status =
          verdict.verdict === "CONFIRMED"
            ? "confirmed"
            : verdict.verdict === "FALSE_POSITIVE"
            ? "false_positive"
            : "open";

        const triageVerdict = `${verdict.verdict}: ${verdict.reasoning} (Exploitability: ${verdict.exploitability})`;

        await query(
          "UPDATE findings SET status=$1, severity=$2, triage_verdict=$3, updated_at=NOW() WHERE id=$4",
          [status, verdict.finalSeverity, triageVerdict, finding.id]
        );
      }

      const confirmed = verdicts.filter((v) => v.verdict === "CONFIRMED").length;
      const falsePositives = verdicts.filter((v) => v.verdict === "FALSE_POSITIVE").length;

      const output = {
        totalFindings: findings.length,
        duplicatesFound: duplicates.size,
        uniqueFindings: uniqueFindings.length,
        confirmed,
        falsePositives,
        needsReview: uniqueFindings.length - confirmed - falsePositives,
        verdicts,
      };

      await this.updateRun(runId, "completed", output);
      this.log("Judgment completed.");
      return output;
    } catch (err) {
      const error = (err as Error).message;
      await this.updateRun(runId, "failed", undefined, error);
      throw err;
    }
  }
}
