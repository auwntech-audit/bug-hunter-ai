import passport from "passport";
import { Strategy as GitHubStrategy } from "passport-github2";
import { query } from "./database";
import type { User } from "../types";

passport.use(
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      callbackURL: process.env.GITHUB_CALLBACK_URL || "http://localhost:3001/api/auth/github/callback",
      scope: ["user:email", "repo", "read:org"],
    },
    async (_accessToken: string, _refreshToken: string, profile: { id: string; username: string; emails?: { value: string }[]; photos?: { value: string }[] }, done: (err: Error | null, user?: User | false) => void) => {
      try {
        const existingUser = await query(
          "SELECT * FROM users WHERE github_id = $1",
          [profile.id]
        );

        if (existingUser.rows.length > 0) {
          await query(
            "UPDATE users SET username=$1, email=$2, avatar_url=$3, access_token=$4, updated_at=NOW() WHERE github_id=$5",
            [
              profile.username,
              profile.emails?.[0]?.value || null,
              profile.photos?.[0]?.value || null,
              _accessToken,
              profile.id,
            ]
          );
          const updated = await query("SELECT * FROM users WHERE github_id = $1", [profile.id]);
          return done(null, updated.rows[0]);
        }

        const newUser = await query(
          "INSERT INTO users (github_id, username, email, avatar_url, access_token) VALUES ($1,$2,$3,$4,$5) RETURNING *",
          [
            profile.id,
            profile.username,
            profile.emails?.[0]?.value || null,
            profile.photos?.[0]?.value || null,
            _accessToken,
          ]
        );
        return done(null, newUser.rows[0]);
      } catch (err) {
        return done(err as Error);
      }
    }
  )
);

passport.serializeUser((user: Express.User, done) => {
  done(null, (user as User).id);
});

passport.deserializeUser(async (id: number, done) => {
  try {
    const result = await query("SELECT * FROM users WHERE id = $1", [id]);
    done(null, result.rows[0] || false);
  } catch (err) {
    done(err);
  }
});

export default passport;
