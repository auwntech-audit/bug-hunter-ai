import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import { query } from "../config/database";
import {
  executeCommand,
  runForgeBuild,
  runForgeTest,
  runSlither,
  runSemgrep,
  listRepoFiles,
  readRepoFile,
} from "../services/sandbox";
import type { User } from "../types";

const router = Router();

router.post("/execute", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { repository_id, command } = req.body;

    if (!command || !repository_id) {
      res.status(400).json({ error: "command and repository_id are required" });
      return;
    }

    const BLOCKED = ["rm -rf /", "shutdown", "reboot", "mkfs", "dd if="];
    if (BLOCKED.some((b) => command.includes(b))) {
      res.status(403).json({ error: "Command not allowed" });
      return;
    }

    const repoResult = await query(
      "SELECT * FROM repositories WHERE id=$1 AND user_id=$2",
      [repository_id, user.id]
    );
    const repo = repoResult.rows[0];
    if (!repo) {
      res.status(404).json({ error: "Repository not found" });
      return;
    }

    const result = await executeCommand({
      command,
      cwd: repo.local_path ? `/tmp/bug-hunter-sandbox/${repo.local_path}` : "/tmp",
      timeout: 60000,
    });

    await query(
      `INSERT INTO traces (repository_id, tool, command, stdout, stderr, exit_code, duration)
       VALUES ($1,'terminal',$2,$3,$4,$5,$6)`,
      [repository_id, command, result.stdout, result.stderr, result.exitCode, result.duration]
    );

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/forge-build/:repoId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const repoResult = await query(
      "SELECT * FROM repositories WHERE id=$1 AND user_id=$2",
      [req.params.repoId, user.id]
    );
    const repo = repoResult.rows[0];
    if (!repo?.local_path) {
      res.status(400).json({ error: "Repository not cloned yet" });
      return;
    }
    const result = await runForgeBuild(repo.local_path);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/forge-test/:repoId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const repoResult = await query(
      "SELECT * FROM repositories WHERE id=$1 AND user_id=$2",
      [req.params.repoId, user.id]
    );
    const repo = repoResult.rows[0];
    if (!repo?.local_path) {
      res.status(400).json({ error: "Repository not cloned yet" });
      return;
    }
    const result = await runForgeTest(repo.local_path);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/slither/:repoId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const repoResult = await query(
      "SELECT * FROM repositories WHERE id=$1 AND user_id=$2",
      [req.params.repoId, user.id]
    );
    const repo = repoResult.rows[0];
    if (!repo?.local_path) {
      res.status(400).json({ error: "Repository not cloned yet" });
      return;
    }
    const result = await runSlither(repo.local_path);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/semgrep/:repoId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const repoResult = await query(
      "SELECT * FROM repositories WHERE id=$1 AND user_id=$2",
      [req.params.repoId, user.id]
    );
    const repo = repoResult.rows[0];
    if (!repo?.local_path) {
      res.status(400).json({ error: "Repository not cloned yet" });
      return;
    }
    const result = await runSemgrep(repo.local_path);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/files/:repoId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const repoResult = await query(
      "SELECT * FROM repositories WHERE id=$1 AND user_id=$2",
      [req.params.repoId, user.id]
    );
    const repo = repoResult.rows[0];
    if (!repo?.local_path) {
      res.status(400).json({ error: "Repository not cloned yet" });
      return;
    }
    const files = await listRepoFiles(repo.local_path);
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/file/:repoId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const filePath = req.query.path as string;
    if (!filePath) {
      res.status(400).json({ error: "path query parameter required" });
      return;
    }
    const repoResult = await query(
      "SELECT * FROM repositories WHERE id=$1 AND user_id=$2",
      [req.params.repoId, user.id]
    );
    const repo = repoResult.rows[0];
    if (!repo?.local_path) {
      res.status(400).json({ error: "Repository not cloned yet" });
      return;
    }
    const content = await readRepoFile(repo.local_path, filePath);
    res.json({ content, path: filePath });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
