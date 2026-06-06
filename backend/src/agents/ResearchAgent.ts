import { BaseAgent, AgentContext } from "./BaseAgent";
import { query } from "../config/database";
import { listRepoFiles, readRepoFile } from "../services/sandbox";

export class ResearchAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super("ResearchAgent", context);
  }

  async execute(input?: Record<string, unknown>): Promise<Record<string, unknown>> {
    const runId = await this.createRun();
    try {
      this.log("Starting repository research...");

      const repoResult = await query("SELECT * FROM repositories WHERE id=$1", [
        this.context.repositoryId,
      ]);
      const repo = repoResult.rows[0];
      if (!repo) throw new Error("Repository not found");

      const repoPath = repo.local_path || repo.name;
      const files = await listRepoFiles(repoPath);

      const solFiles = files.filter((f) => f.endsWith(".sol"));
      const configFiles = files.filter((f) =>
        ["foundry.toml", "hardhat.config.js", "hardhat.config.ts", "package.json", "README.md"].some(
          (cf) => f.endsWith(cf)
        )
      );

      let readmeContent = "";
      let foundryConfig = "";
      try {
        readmeContent = await readRepoFile(repoPath, "README.md");
      } catch {}
      try {
        foundryConfig = await readRepoFile(repoPath, "foundry.toml");
      } catch {}

      const sampleSolContents: Record<string, string> = {};
      for (const sol of solFiles.slice(0, 5)) {
        try {
          sampleSolContents[sol] = await readRepoFile(repoPath, sol.replace("./", ""));
        } catch {}
      }

      const prompt = `You are a smart contract security researcher. Analyze this repository structure and identify attack surfaces.

Repository: ${repo.full_name}
Files found: ${files.length} total, ${solFiles.length} Solidity files

Solidity files:
${solFiles.slice(0, 30).join("\n")}

Config files: ${configFiles.join(", ")}

README:
${readmeContent.substring(0, 2000)}

${foundryConfig ? `Foundry config:\n${foundryConfig.substring(0, 500)}` : ""}

Sample contract contents:
${Object.entries(sampleSolContents)
  .map(([file, content]) => `\n### ${file}\n${content.substring(0, 1000)}`)
  .join("\n")}

Provide a structured analysis with:
1. Repository Overview
2. Architecture Summary  
3. Key Contracts Identified
4. Potential Attack Surfaces (list each as: TYPE | FILE | DESCRIPTION)
5. Recommended Testing Strategy
6. Priority Areas to Audit

Format attack surfaces as JSON array at the end:
\`\`\`json
[{"type": "...", "file": "...", "description": "...", "severity": "high|medium|low"}]
\`\`\``;

      const analysis = await this.think([{ role: "user", content: prompt }]);

      const attackSurfaces: Array<{ type: string; file: string; description: string; severity: string }> = [];
      const jsonMatch = analysis.match(/```json\n([\s\S]*?)\n```/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[1]);
          attackSurfaces.push(...parsed);
        } catch {}
      }

      const output = {
        totalFiles: files.length,
        solidityFiles: solFiles.length,
        files,
        analysis,
        attackSurfaces,
        configFiles,
      };

      await this.updateRun(runId, "completed", output);
      this.log("Research completed.");
      return output;
    } catch (err) {
      const error = (err as Error).message;
      await this.updateRun(runId, "failed", undefined, error);
      throw err;
    }
  }
}
