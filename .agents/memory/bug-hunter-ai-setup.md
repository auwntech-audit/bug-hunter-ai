---
name: Bug Hunter AI Setup
description: Architecture decisions, env config quirks, and deployment notes for the Bug Hunter AI workspace
---

## Key Architecture Decisions

- **Frontend**: Next.js 14 on port 5000 (webview workflow)
- **Backend**: Express + TypeScript on port 3001 (console workflow)
- **Proxy**: next.config.js rewrites `/api/backend/:path*` → `http://localhost:3001/api/:path*` — so frontend always uses relative `/api/backend/...` URLs (avoids CORS)
- **Auth**: NextAuth (frontend sessions, JWT strategy) + passport-github2 (backend, for GitHub API access token storage)

## Critical Config Quirks

- `next.config.ts` is NOT supported in Next.js 14 — must be `next.config.js` with `module.exports`
- Backend must bind to `0.0.0.0` (not `localhost`) for Replit workflow port detection to work
- `@radix-ui/react-badge`, `@radix-ui/react-accordion`, `@radix-ui/react-alert-dialog`, `@radix-ui/react-tooltip` do NOT exist in the npm registry — never add them
- `xterm` and `xterm-addon-fit` should be removed (peer dep issues with Next.js 14)
- Frontend `npm install` requires `--legacy-peer-deps`

## Environment Variables

- `NEXTAUTH_URL`: must be set to the full Replit dev domain URL (https://...)
- `NEXTAUTH_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GROQ_API_KEY`: set as Replit secrets
- `NEXT_PUBLIC_API_URL`: not used by frontend code (uses relative `/api/backend` path); only in next.config.js rewrite destination which hardcodes `http://localhost:3001`
- `SESSION_SECRET`: auto-provided by Replit
- `DATABASE_URL`, `PG*`: auto-provided by Replit PostgreSQL

**Why:** REPLIT_DEV_DOMAIN secret returns `true` (masked) in code_execution — get the real value from bash `echo $REPLIT_DEV_DOMAIN` instead.

## Workflows

- `Backend API`: `cd backend && npm run dev`, port 3001, outputType: console
- `Start application`: `cd frontend && npm run dev`, port 5000, outputType: webview
