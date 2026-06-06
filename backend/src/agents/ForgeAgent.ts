import { BaseAgent, AgentContext } from "./BaseAgent";
import { query } from "../config/database";
import { runForgeBuild, runForgeTest } from "../services/sandbox";

interface TestResult {
  name: string;
  status: "pass" | "fail";
  gasUsed?: number;
  reason?: string;
}

export class ForgeAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super("ForgeAgent", context);
  }

  private parseForgeTestOutput(output: string): TestResult[] {
    const results: TestResult[] = [];
    const lines = output.split("\n");

    for (const line of lines) {
      const passMatch = line.match(/\[PASS\]\s+(\w+)\s*\(gas:\s*(\d+)\)/);
      const failMatch = line.match(/\[FAIL\]\s+(\w+)\s*(?:Reason:\s*(.+))?/);

      if (passMatch) {
        results.push({
          name: passMatch[1],
          status: "pass",
          gasUsed: parseInt(passMatch[2]),
        });
      } else if (failMatch) {
        results.push({
          name: failMatch[1],
          status: "fail",
          reason: failMatch[2] || "Unknown failure",
        });
      }
    }

    return results;
  }

  async execute(input?: Record<string, unknown>): Promise<Record<string, unknown>> {
    const runId = await this.createRun();
    try {
      this.log("Starting Forge build and test...");

      const repoResult = await query("SELECT * FROM repositories WHERE id=$1", [
        this.context.repositoryId,
      ]);
      const repo = repoResult.rows[0];
      if (!repo?.local_path) throw new Error("Repository not cloned yet");

      this.log("Running forge build...");
      const buildResult = await runForgeBuild(repo.local_path);
      await this.saveTrace(
        "forge",
        "forge build",
        buildResult.stdout,
        buildResult.stderr,
        buildResult.exitCode,
        buildResult.duration
      );

      this.log("Running forge test...");
      const testResult = await runForgeTest(repo.local_path, "-vvv");
      await this.saveTrace(
        "forge",
        "forge test -vvv",
        testResult.stdout,
        testResult.stderr,
        testResult.exitCode,
        testResult.duration
      );

      const testResults = this.parseForgeTestOutput(testResult.stdout);
      const failedTests = testResults.filter((t) => t.status === "fail");

      if (failedTests.length > 0) {
        const analysisPrompt = `Analyze these failing Foundry tests and identify if they represent security vulnerabilities:

Build output:
${buildResult.stdout.substring(0, 1000)}

Test output:
${testResult.stdout.substring(0, 3000)}

Failed tests:
${failedTests.map((t) => `- ${t.name}: ${t.reason}`).join("\n")}

For each failed test, determine:
1. Is this a security vulnerability or just a logic error?
2. What is the potential impact?
3. Severity (critical/high/medium/low)?

Format findings as JSON:
\`\`\`json
[{"title":"...","description":"...","severity":"...","category":"...","testName":"..."}]
\`\`\``;

        const analysis = await this.think([{ role: "user", content: analysisPrompt }]);

        const jsonMatch = analysis.match(/```json\n([\s\S]*?)\n```/);
        if (jsonMatch) {
          try {
            const findings = JSON.parse(jsonMatch[1]);
            for (const f of findings) {
              await this.saveFinding({
                title: f.title,
                description: f.description,
                severity: f.severity,
                category: f.category || "test-failure",
                tool: "forge",
              });
            }
          } catch {}
        }
      }

      const output = {
        buildSuccess: buildResult.exitCode === 0,
        buildOutput: buildResult.stdout,
        testResults,
        passedTests: testResults.filter((t) => t.status === "pass").length,
        failedTests: failedTests.length,
        testOutput: testResult.stdout,
      };

      await this.updateRun(runId, "completed", output);
      this.log("Forge analysis completed.");
      return output;
    } catch (err) {
      const error = (err as Error).message;
      await this.updateRun(runId, "failed", undefined, error);
      throw err;
    }
  }
}
