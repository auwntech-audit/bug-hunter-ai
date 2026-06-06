"use client";

import { useEffect, useState } from "react";
import { api, FindingStats } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, GitBranch, FileText, Bug, Shield, Zap, CheckCircle2 } from "lucide-react";

export default function DashboardPage() {
  const [stats, setStats] = useState<FindingStats | null>(null);
  const [repoCount, setRepoCount] = useState(0);
  const [reportCount, setReportCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.findings.stats(),
      api.repos.list(),
      api.reports.list(),
    ]).then(([s, repos, reports]) => {
      setStats(s);
      setRepoCount(repos.length);
      setReportCount(reports.length);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const cards = [
    { label: "Repositories", value: repoCount, icon: GitBranch, color: "text-blue-400" },
    { label: "Total Findings", value: stats?.total || 0, icon: Bug, color: "text-orange-400" },
    { label: "Critical", value: stats?.critical || 0, icon: AlertTriangle, color: "text-red-400" },
    { label: "High", value: stats?.high || 0, icon: AlertTriangle, color: "text-orange-400" },
    { label: "Confirmed", value: stats?.confirmed || 0, icon: CheckCircle2, color: "text-green-400" },
    { label: "Reports", value: reportCount, icon: FileText, color: "text-purple-400" },
  ];

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">AI Bug Hunting Workspace Overview</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 bg-card border border-border rounded-lg animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {cards.map(({ label, value, icon: Icon, color }) => (
            <Card key={label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
                <Icon className={`w-5 h-5 ${color}`} />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-6">
        {[
          { icon: Shield, title: "Research Agent", desc: "Analyzes repository structure and identifies attack surfaces using AI." },
          { icon: Bug, title: "Trace Agent", desc: "Runs Slither & Semgrep, collects static analysis traces and stack traces." },
          { icon: Zap, title: "Judge Agent", desc: "Deduplicates findings, assigns severity, and produces triage verdicts." },
        ].map(({ icon: Icon, title, desc }) => (
          <Card key={title}>
            <CardHeader>
              <div className="flex items-center gap-3">
                <Icon className="w-5 h-5 text-blue-400" />
                <CardTitle className="text-base">{title}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
