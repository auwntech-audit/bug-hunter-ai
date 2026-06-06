import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

export function severityColor(severity: string): string {
  const map: Record<string, string> = {
    critical: "severity-critical",
    high: "severity-high",
    medium: "severity-medium",
    low: "severity-low",
    informational: "severity-informational",
  };
  return map[severity?.toLowerCase()] || "severity-informational";
}

export function statusColor(status: string): string {
  const map: Record<string, string> = {
    confirmed: "status-confirmed",
    open: "status-open",
    duplicate: "status-duplicate",
    false_positive: "status-false_positive",
  };
  return map[status?.toLowerCase()] || "status-open";
}

export function truncate(str: string, maxLen = 80): string {
  if (!str) return "";
  return str.length > maxLen ? str.slice(0, maxLen) + "…" : str;
}
