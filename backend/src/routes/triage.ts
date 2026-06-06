import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import { query } from "../config/database";
import type { User } from "../types";

const router = Router();

router.get("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { repository_id } = req.query;

    let sql = `
      SELECT f.*, r.name as repo_name
      FROM findings f
      JOIN repositories r ON r.id = f.repository_id
      WHERE f.user_id = $1 AND f.status = 'open' AND f.is_duplicate = false
    `;
    const params: unknown[] = [user.id];

    if (repository_id) {
      sql += " AND f.repository_id = $2";
      params.push(repository_id);
    }

    sql += " ORDER BY CASE f.severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 ELSE 5 END, f.created_at ASC";

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/:id/verdict", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { verdict, severity, notes } = req.body;

    const validVerdicts = ["confirmed", "false_positive", "duplicate", "open"];
    if (!validVerdicts.includes(verdict)) {
      res.status(400).json({ error: "Invalid verdict" });
      return;
    }

    const result = await query(
      `UPDATE findings
       SET status=$1, severity=COALESCE($2, severity),
           triage_verdict=$3, updated_at=NOW()
       WHERE id=$4 AND user_id=$5 RETURNING *`,
      [verdict, severity, notes || verdict, req.params.id, user.id]
    );

    if (!result.rows[0]) {
      res.status(404).json({ error: "Finding not found" });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/summary/:repoId", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const result = await query(
      `SELECT
        COUNT(*) as total,
        COUNT(CASE WHEN status='open' AND is_duplicate=false THEN 1 END) as pending_triage,
        COUNT(CASE WHEN status='confirmed' THEN 1 END) as confirmed,
        COUNT(CASE WHEN status='false_positive' THEN 1 END) as false_positives,
        COUNT(CASE WHEN is_duplicate=true THEN 1 END) as duplicates,
        COUNT(CASE WHEN severity='critical' AND status='confirmed' THEN 1 END) as critical,
        COUNT(CASE WHEN severity='high' AND status='confirmed' THEN 1 END) as high,
        COUNT(CASE WHEN severity='medium' AND status='confirmed' THEN 1 END) as medium,
        COUNT(CASE WHEN severity='low' AND status='confirmed' THEN 1 END) as low
      FROM findings WHERE repository_id=$1 AND user_id=$2`,
      [req.params.repoId, user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
