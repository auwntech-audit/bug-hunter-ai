import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import { query } from "../config/database";
import { AgentOrchestrator, AgentType } from "../agents/AgentOrchestrator";
import { getAvailableProviders } from "../services/ai";
import type { User } from "../types";
import type { AIProviderType } from "../services/ai";

const router = Router();

router.post("/run", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const {
      agent_type,
      repository_id,
      provider = "groq",
      model,
      input,
    } = req.body;

    if (!agent_type || !repository_id) {
      res.status(400).json({ error: "agent_type and repository_id required" });
      return;
    }

    const repoResult = await query(
      "SELECT id FROM repositories WHERE id=$1 AND user_id=$2",
      [repository_id, user.id]
    );
    if (!repoResult.rows[0]) {
      res.status(404).json({ error: "Repository not found" });
      return;
    }

    const orchestrator = new AgentOrchestrator();
    const result = await orchestrator.runAgent(
      agent_type as AgentType,
      {
        repositoryId: parseInt(repository_id),
        userId: user.id,
        provider: provider as AIProviderType,
        model,
      },
      input
    );

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/runs", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { repository_id } = req.query;

    let sql = `
      SELECT ar.*, r.name as repo_name
      FROM agent_runs ar
      JOIN repositories r ON r.id = ar.repository_id
      WHERE ar.user_id = $1
    `;
    const params: unknown[] = [user.id];

    if (repository_id) {
      sql += " AND ar.repository_id = $2";
      params.push(repository_id);
    }

    sql += " ORDER BY ar.created_at DESC LIMIT 50";
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/runs/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const result = await query(
      "SELECT * FROM agent_runs WHERE id=$1 AND user_id=$2",
      [req.params.id, user.id]
    );
    if (!result.rows[0]) {
      res.status(404).json({ error: "Agent run not found" });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/providers", requireAuth, (_req: Request, res: Response) => {
  res.json(getAvailableProviders());
});

export default router;
