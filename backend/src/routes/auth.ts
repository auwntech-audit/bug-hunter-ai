import { Router, Request, Response } from "express";
import passport from "../config/passport";

const router = Router();

router.get(
  "/github",
  passport.authenticate("github", { scope: ["user:email", "repo", "read:org"] })
);

router.get(
  "/github/callback",
  passport.authenticate("github", { failureRedirect: `${process.env.FRONTEND_URL}/login?error=auth_failed` }),
  (req: Request, res: Response) => {
    res.redirect(`${process.env.FRONTEND_URL || "http://localhost:5000"}/dashboard`);
  }
);

router.post("/logout", (req: Request, res: Response) => {
  req.logout(() => {
    res.json({ success: true });
  });
});

router.get("/me", (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  const user = req.user as Express.User;
  res.json({
    id: user.id,
    username: user.username,
    email: user.email,
    avatar_url: user.avatar_url,
    github_id: user.github_id,
  });
});

export default router;
