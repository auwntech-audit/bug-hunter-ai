import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import { query } from "../config/database";
import type { User } from "../types";

const router = Router();

router.get("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { repository_id, tool } = req.query;

    let sql = `
      SELECT t.*, r.name as repo_name
      FROM traces t
      JOIN repositories r ON r.id = t.repository_id
      WHERE r.user_id = $1
    `;
    const params: unknown[] = [user.id];
    let idx = 2;

    if (repository_id) {
      sql += ` AND t.repository_id = $${idx++}`;
      params.push(repository_id);
    }
    if (tool) {
      sql += ` AND t.tool = $${idx++}`;
      params.push(tool);
    }

    sql += " ORDER BY t.created_at DESC LIMIT 100";
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const result = await query(
      `SELECT t.*, r.name as repo_name FROM traces t
       JOIN repositories r ON r.id = t.repository_id
       WHERE t.id=$1 AND r.user_id=$2`,
      [req.params.id, user.id]
    );
    if (!result.rows[0]) {
      res.status(404).json({ error: "Trace not found" });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
