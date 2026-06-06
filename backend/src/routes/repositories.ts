import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import { query } from "../config/database";
import { getUserRepos, getRepo, forkRepo, searchRepos, getRepoContents } from "../services/github";
import type { User } from "../types";

const router = Router();

router.get("/", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const result = await query(
      "SELECT * FROM repositories WHERE user_id=$1 ORDER BY updated_at DESC",
      [user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/github", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const page = parseInt(req.query.page as string) || 1;
    const repos = await getUserRepos(user.access_token, page);
    res.json(repos);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/search", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const q = req.query.q as string;
    if (!q) {
      res.status(400).json({ error: "Query parameter 'q' is required" });
      return;
    }
    const results = await searchRepos(user.access_token, q);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/import", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { owner, repo: repoName } = req.body;

    const ghRepo = await getRepo(user.access_token, owner, repoName);

    const existing = await query(
      "SELECT id FROM repositories WHERE user_id=$1 AND github_id=$2",
      [user.id, String(ghRepo.id)]
    );

    if (existing.rows.length > 0) {
      res.status(409).json({ error: "Repository already imported" });
      return;
    }

    const result = await query(
      `INSERT INTO repositories
       (user_id, github_id, name, full_name, url, clone_url, description, language, is_forked)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [
        user.id,
        String(ghRepo.id),
        ghRepo.name,
        ghRepo.full_name,
        ghRepo.html_url,
        ghRepo.clone_url,
        ghRepo.description,
        ghRepo.language,
        ghRepo.fork,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/fork", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const { owner, repo: repoName } = req.body;

    const forked = await forkRepo(user.access_token, owner, repoName);

    const result = await query(
      `INSERT INTO repositories
       (user_id, github_id, name, full_name, url, clone_url, description, language, is_forked)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true) RETURNING *`,
      [
        user.id,
        String(forked.id),
        forked.name,
        forked.full_name,
        forked.html_url,
        forked.clone_url,
        forked.description,
        forked.language,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const result = await query(
      "SELECT * FROM repositories WHERE id=$1 AND user_id=$2",
      [req.params.id, user.id]
    );
    if (!result.rows[0]) {
      res.status(404).json({ error: "Repository not found" });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/:id/files", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    const repoResult = await query(
      "SELECT * FROM repositories WHERE id=$1 AND user_id=$2",
      [req.params.id, user.id]
    );
    const repo = repoResult.rows[0];
    if (!repo) {
      res.status(404).json({ error: "Repository not found" });
      return;
    }

    const [owner, repoName] = repo.full_name.split("/");
    const path = (req.query.path as string) || "";
    const contents = await getRepoContents(user.access_token, owner, repoName, path);
    res.json(contents);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.delete("/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = req.user as User;
    await query("DELETE FROM repositories WHERE id=$1 AND user_id=$2", [req.params.id, user.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
