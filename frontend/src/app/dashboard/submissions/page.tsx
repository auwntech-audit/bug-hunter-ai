"use client";

import { useEffect, useState } from "react";
import { api, Report, AgentRun } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Send, Bot, CheckCircle, XCircle, Clock, Loader } from "lucide-react";
import { formatDate, formatDuration } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const AGENT_ICONS: Record<string, string> = {
  clone: "🔄",
  research: "🔬",
  forge: "🔨",
  trace: "📡",
  judge: "⚖️",
  report: "📝",
  full: "🚀",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-400/10 text-yellow-400",
  running: "bg-blue-400/10 text-blue-400 animate-pulse",
  completed: "bg-green-400/10 text-green-400",
  failed: "bg-red-400/10 text-red-400",
};

export default function SubmissionsPage() {
  const [submitted, setSubmitted] = useState<Report[]>([]);
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    Promise.all([api.reports.list(), api.agents.runs()])
      .then(([reports, runs]) => {
        setSubmitted(reports.filter((r) => r.status === "submitted"));
        setAgentRuns(runs);
      })
      .catch((e) => toast({ title: "Error", description: (e as Error).message, variant: "destructive" }))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Submission Center</h1>
        <p className="text-muted-foreground">Track submitted reports and agent execution history</p>
      </div>

      <Tabs defaultValue="submissions">
        <TabsList>
          <TabsTrigger value="submissions" className="gap-2"><Send className="w-4 h-4" /> Submissions ({submitted.length})</TabsTrigger>
          <TabsTrigger value="agents" className="gap-2"><Bot className="w-4 h-4" /> Agent Runs ({agentRuns.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="submissions" className="mt-6">
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-24 bg-card border rounded-lg animate-pulse" />)}</div>
          ) : submitted.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              <Send className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p>No submitted reports yet. Submit reports from the Reports page.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {submitted.map((r) => (
                <Card key={r.id}>
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-sm">{r.title}</h3>
                        <p className="text-xs text-muted-foreground mt-1">{r.repo_name}</p>
                        {r.submitted_at && (
                          <p className="text-xs text-green-400 mt-1 flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> Submitted {formatDate(r.submitted_at)}
                          </p>
                        )}
                      </div>
                      <Badge className="bg-green-400/10 text-green-400 border border-green-400/20">Submitted</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="agents" className="mt-6">
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 bg-card border rounded-lg animate-pulse" />)}</div>
          ) : agentRuns.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              <Bot className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p>No agent runs yet. Start from the Repositories page.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {agentRuns.map((run) => (
                <Card key={run.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{AGENT_ICONS[run.agent_type] || "🤖"}</span>
                        <div>
                          <p className="text-sm font-medium capitalize">{run.agent_type} Agent</p>
                          <p className="text-xs text-muted-foreground">{run.repo_name}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[run.status] || ""}`}>
                          {run.status}
                        </span>
                        {run.error && (
                          <span className="text-xs text-red-400 max-w-xs truncate">{run.error}</span>
                        )}
                        <span className="text-xs text-muted-foreground">{formatDate(run.created_at)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
