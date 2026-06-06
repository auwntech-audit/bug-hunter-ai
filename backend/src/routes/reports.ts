import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import { query } from "../config/database";
import { createBranch, commitFile, createPullRequest } from "../services/github";
import type { User } from "../types";

const router = Router();

router.get("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { repository_id } = req.query;

    let sql = `
      SELECT rpt.*, r.name as repo_name, f.title as finding_title, f.severity as finding_severity
      FROM reports rpt
      JOIN repositories r ON r.id = rpt.repository_id
      LEFT JOIN findings f ON f.id = rpt.finding_id
      WHERE rpt.user_id = $1
    `;
    const params: unknown[] = [user.id];

    if (repository_id) {
      sql += " AND rpt.repository_id = $2";
      params.push(repository_id);
    }

    sql += " ORDER BY rpt.created_at DESC";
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
      `SELECT rpt.*, r.name as repo_name, r.full_name as repo_full_name
       FROM reports rpt
       JOIN repositories r ON r.id = rpt.repository_id
       WHERE rpt.id=$1 AND rpt.user_id=$2`,
      [req.params.id, user.id]
    );
    if (!result.rows[0]) {
      res.status(404).json({ error: "Report not found" });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/:id/submit", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { platform, notes } = req.body;

    const reportResult = await query(
      `SELECT rpt.*, r.full_name as repo_full_name FROM reports rpt
       JOIN repositories r ON r.id = rpt.repository_id
       WHERE rpt.id=$1 AND rpt.user_id=$2`,
      [req.params.id, user.id]
    );
    const report = reportResult.rows[0];
    if (!report) {
      res.status(404).json({ error: "Report not found" });
      return;
    }

    if (platform === "github_pr") {
      const [owner, repoName] = report.repo_full_name.split("/");
      const branchName = `bug-report-${Date.now()}`;

      await createBranch(user.access_token, owner, repoName, branchName);
      await commitFile(
        user.access_token,
        owner,
        repoName,
        `security-reports/${branchName}.md`,
        report.content,
        `Security Report: ${report.title}`,
        branchName
      );

      const pr = await createPullRequest(
        user.access_token,
        owner,
        repoName,
        report.title,
        report.content,
        branchName
      );

      await query(
        "UPDATE reports SET status='submitted', submitted_at=NOW() WHERE id=$1",
        [report.id]
      );

      res.json({ success: true, pr_url: pr.html_url, pr_number: pr.number });
    } else {
      await query(
        "UPDATE reports SET status='submitted', submitted_at=NOW() WHERE id=$1",
        [report.id]
      );
      res.json({ success: true, message: `Report marked as submitted to ${platform || "platform"}` });
    }
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    await query("DELETE FROM reports WHERE id=$1 AND user_id=$2", [req.params.id, user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
