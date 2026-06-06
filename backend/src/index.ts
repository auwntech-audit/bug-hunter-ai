import express from "express";
import { createServer } from "http";
import { Server as SocketServer } from "socket.io";
import session from "express-session";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv";

import passport from "./config/passport";
import { pool } from "./config/database";
import { errorHandler, notFound } from "./middleware/errorHandler";

import authRoutes from "./routes/auth";
import repositoryRoutes from "./routes/repositories";
import findingRoutes from "./routes/findings";
import traceRoutes from "./routes/traces";
import reportRoutes from "./routes/reports";
import sandboxRoutes from "./routes/sandbox";
import agentRoutes from "./routes/agents";
import triageRoutes from "./routes/triage";

import { AgentOrchestrator } from "./agents/AgentOrchestrator";

dotenv.config();

const app = express();
const httpServer = createServer(app);

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5000";

const io = new SocketServer(httpServer, {
  cors: {
    origin: FRONTEND_URL,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
  })
);

app.use(
  cors({
    origin: FRONTEND_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(morgan("dev"));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || "bug-hunter-ai-secret-change-in-production",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/auth", authRoutes);
app.use("/api/repositories", repositoryRoutes);
app.use("/api/findings", findingRoutes);
app.use("/api/traces", traceRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/sandbox", sandboxRoutes);
app.use("/api/agents", agentRoutes);
app.use("/api/triage", triageRoutes);

io.on("connection", (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on("join:repo", (repoId: string) => {
    socket.join(`repo:${repoId}`);
  });

  socket.on("disconnect", () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

app.use(notFound);
app.use(errorHandler);

const PORT = parseInt(process.env.PORT || "3001");

async function start() {
  try {
    await pool.query("SELECT 1");
    console.log("Database connection established");

    httpServer.listen(PORT, "localhost", () => {
      console.log(`Bug Hunter AI Backend running on http://localhost:${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
}

start();

export { io };
