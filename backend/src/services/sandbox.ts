import { spawn, exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs";
import * as path from "path";
import type { SandboxCommand, SandboxResult } from "../types";

const execAsync = promisify(exec);

export const SANDBOX_BASE_DIR = process.env.SANDBOX_DIR || "/tmp/bug-hunter-sandbox";

export function ensureSandboxDir(repoPath: string): string {
  const fullPath = path.join(SANDBOX_BASE_DIR, repoPath);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
  return fullPath;
}

export async function executeCommand(
  cmd: SandboxCommand,
  onStdout?: (data: string) => void,
  onStderr?: (data: string) => void
): Promise<SandboxResult> {
  const startTime = Date.now();
  const cwd = cmd.cwd || SANDBOX_BASE_DIR;
  const timeout = cmd.timeout || 120000;

  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";

    const [command, ...args] = cmd.command.split(" ");
    const proc = spawn(command, args, {
      cwd,
      shell: true,
      env: { ...process.env, PATH: process.env.PATH },
    });

    const timer = setTimeout(() => {
      proc.kill("SIGTERM");
      stderr += "\n[TIMEOUT] Process killed after timeout";
    }, timeout);

    proc.stdout.on("data", (data: Buffer) => {
      const text = data.toString();
      stdout += text;
      onStdout?.(text);
    });

    proc.stderr.on("data", (data: Buffer) => {
      const text = data.toString();
      stderr += text;
      onStderr?.(text);
    });

    proc.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({
        stdout,
        stderr,
        exitCode: exitCode || 0,
        duration: Date.now() - startTime,
      });
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      resolve({
        stdout,
        stderr: stderr + `\n[ERROR] ${err.message}`,
        exitCode: 1,
        duration: Date.now() - startTime,
      });
    });
  });
}

export async function cloneRepository(
  cloneUrl: string,
  targetDir: string,
  accessToken?: string
): Promise<SandboxResult> {
  ensureSandboxDir("");
  let url = cloneUrl;
  if (accessToken && cloneUrl.startsWith("https://")) {
    url = cloneUrl.replace("https://", `https://${accessToken}@`);
  }

  const safeDir = path.join(SANDBOX_BASE_DIR, targetDir);
  return executeCommand({
    command: `git clone --depth 1 "${url}" "${safeDir}"`,
    cwd: SANDBOX_BASE_DIR,
    timeout: 180000,
  });
}

export async function runForgeBuild(repoPath: string): Promise<SandboxResult> {
  const cwd = path.join(SANDBOX_BASE_DIR, repoPath);
  return executeCommand({ command: "forge build", cwd, timeout: 300000 });
}

export async function runForgeTest(repoPath: string, verbosity = "-vvv"): Promise<SandboxResult> {
  const cwd = path.join(SANDBOX_BASE_DIR, repoPath);
  return executeCommand({ command: `forge test ${verbosity} 2>&1`, cwd, timeout: 300000 });
}

export async function runSlither(repoPath: string): Promise<SandboxResult> {
  const cwd = path.join(SANDBOX_BASE_DIR, repoPath);
  return executeCommand({
    command: "slither . --json /tmp/slither-output.json 2>&1 || cat /tmp/slither-output.json",
    cwd,
    timeout: 300000,
  });
}

export async function runSemgrep(repoPath: string): Promise<SandboxResult> {
  const cwd = path.join(SANDBOX_BASE_DIR, repoPath);
  return executeCommand({
    command: "semgrep --config=auto --json 2>&1",
    cwd,
    timeout: 300000,
  });
}

export async function listRepoFiles(repoPath: string): Promise<string[]> {
  const cwd = path.join(SANDBOX_BASE_DIR, repoPath);
  try {
    const { stdout } = await execAsync("find . -type f -not -path './.git/*' | head -200", { cwd });
    return stdout.split("\n").filter(Boolean);
  } catch {
    return [];
  }
}

export async function readRepoFile(repoPath: string, filePath: string): Promise<string> {
  const fullPath = path.join(SANDBOX_BASE_DIR, repoPath, filePath);
  const safePath = path.resolve(fullPath);
  const safeBase = path.resolve(path.join(SANDBOX_BASE_DIR, repoPath));
  if (!safePath.startsWith(safeBase)) {
    throw new Error("Path traversal detected");
  }
  return fs.promises.readFile(safePath, "utf-8");
}
