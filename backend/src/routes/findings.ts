import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import { query } from "../config/database";
import type { User } from "../types";

const router = Router();

router.get("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { repository_id, severity, status, page = "1", limit = "20" } = req.query;

    let sql = `
      SELECT f.*, r.name as repo_name, r.full_name as repo_full_name
      FROM findings f
      JOIN repositories r ON r.id = f.repository_id
      WHERE f.user_id = $1
    `;
    const params: unknown[] = [user.id];
    let idx = 2;

    if (repository_id) {
      sql += ` AND f.repository_id = $${idx++}`;
      params.push(repository_id);
    }
    if (severity) {
      sql += ` AND f.severity = $${idx++}`;
      params.push(severity);
    }
    if (status) {
      sql += ` AND f.status = $${idx++}`;
      params.push(status);
    }

    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
    sql += ` ORDER BY
      CASE f.severity
        WHEN 'critical' THEN 1
        WHEN 'high' THEN 2
        WHEN 'medium' THEN 3
        WHEN 'low' THEN 4
        ELSE 5
      END,
      f.created_at DESC
      LIMIT $${idx++} OFFSET $${idx}`;
    params.push(parseInt(limit as string), offset);

    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/stats", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const result = await query(
      `SELECT
        COUNT(*) as total,
        COUNT(CASE WHEN severity='critical' THEN 1 END) as critical,
        COUNT(CASE WHEN severity='high' THEN 1 END) as high,
        COUNT(CASE WHEN severity='medium' THEN 1 END) as medium,
        COUNT(CASE WHEN severity='low' THEN 1 END) as low,
        COUNT(CASE WHEN status='confirmed' THEN 1 END) as confirmed,
        COUNT(CASE WHEN status='open' THEN 1 END) as open,
        COUNT(CASE WHEN is_duplicate=true THEN 1 END) as duplicates
       FROM findings WHERE user_id=$1`,
      [user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const result = await query(
      `SELECT f.*, r.name as repo_name FROM findings f
       JOIN repositories r ON r.id = f.repository_id
       WHERE f.id=$1 AND f.user_id=$2`,
      [req.params.id, user.id]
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

router.patch("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { status, severity, triage_verdict } = req.body;

    const result = await query(
      `UPDATE findings SET
        status = COALESCE($1, status),
        severity = COALESCE($2, severity),
        triage_verdict = COALESCE($3, triage_verdict),
        updated_at = NOW()
       WHERE id=$4 AND user_id=$5 RETURNING *`,
      [status, severity, triage_verdict, req.params.id, user.id]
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

router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    await query("DELETE FROM findings WHERE id=$1 AND user_id=$2", [req.params.id, user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
