import { BaseAgent, AgentContext } from "./BaseAgent";
import { query } from "../config/database";
import { cloneRepository, ensureSandboxDir } from "../services/sandbox";
import * as path from "path";

export class CloneAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super("CloneAgent", context);
  }

  async execute(input?: Record<string, unknown>): Promise<Record<string, unknown>> {
    const runId = await this.createRun();
    try {
      this.log("Starting repository clone...");

      const repoResult = await query("SELECT * FROM repositories WHERE id=$1", [
        this.context.repositoryId,
      ]);
      const repo = repoResult.rows[0];
      if (!repo) throw new Error("Repository not found");

      const userResult = await query("SELECT * FROM users WHERE id=$1", [this.context.userId]);
      const user = userResult.rows[0];

      await query("UPDATE repositories SET status='cloning' WHERE id=$1", [
        this.context.repositoryId,
      ]);

      const targetDir = `user_${this.context.userId}/${repo.name}_${this.context.repositoryId}`;
      ensureSandboxDir(targetDir);

      const result = await cloneRepository(repo.clone_url, targetDir, user?.access_token);

      await this.saveTrace(
        "git",
        `git clone ${repo.clone_url}`,
        result.stdout,
        result.stderr,
        result.exitCode,
        result.duration
      );

      if (result.exitCode !== 0) {
        await query("UPDATE repositories SET status='error' WHERE id=$1", [
          this.context.repositoryId,
        ]);
        throw new Error(`Clone failed: ${result.stderr}`);
      }

      const localPath = targetDir;
      await query(
        "UPDATE repositories SET status='ready', local_path=$1, updated_at=NOW() WHERE id=$2",
        [localPath, this.context.repositoryId]
      );

      const output = {
        localPath,
        exitCode: result.exitCode,
        duration: result.duration,
        stdout: result.stdout,
        stderr: result.stderr,
      };

      await this.updateRun(runId, "completed", output);
      this.log(`Clone completed to ${localPath}`);
      return output;
    } catch (err) {
      const error = (err as Error).message;
      await this.updateRun(runId, "failed", undefined, error);
      throw err;
    }
  }
}
