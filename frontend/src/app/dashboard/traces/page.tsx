"use client";

import { useEffect, useState } from "react";
import { api, Trace } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Terminal, CheckCircle, XCircle, Clock } from "lucide-react";
import { formatDate, formatDuration } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const TOOL_COLORS: Record<string, string> = {
  forge: "bg-orange-400/10 text-orange-400",
  slither: "bg-purple-400/10 text-purple-400",
  semgrep: "bg-blue-400/10 text-blue-400",
  git: "bg-green-400/10 text-green-400",
  terminal: "bg-gray-400/10 text-gray-400",
};

export default function TracesPage() {
  const [traces, setTraces] = useState<Trace[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Trace | null>(null);
  const [toolFilter, setToolFilter] = useState("all");
  const { toast } = useToast();

  useEffect(() => { loadTraces(); }, []);

  async function loadTraces() {
    try {
      const data = await api.traces.list();
      setTraces(data);
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  const filtered = toolFilter === "all" ? traces : traces.filter((t) => t.tool === toolFilter);
  const tools = Array.from(new Set(traces.map((t) => t.tool)));

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Traces</h1>
        <p className="text-muted-foreground">Execution logs from all security tools</p>
      </div>

      <div className="flex gap-3">
        <Select value={toolFilter} onValueChange={setToolFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Filter by tool" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Tools</SelectItem>
            {tools.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 bg-card border rounded-lg animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Terminal className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p>No traces yet. Run an AI agent to collect traces.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => (
            <Card key={t.id} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setSelected(t)}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${TOOL_COLORS[t.tool] || "bg-gray-400/10 text-gray-400"}`}>
                      {t.tool}
                    </span>
                    <code className="text-xs font-mono text-muted-foreground truncate max-w-md">{t.command}</code>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {t.exit_code === 0
                      ? <CheckCircle className="w-4 h-4 text-green-400" />
                      : <XCircle className="w-4 h-4 text-red-400" />}
                    {t.duration && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" />{formatDuration(t.duration)}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground">{formatDate(t.created_at)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        {selected && (
          <DialogContent className="max-w-4xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-sm font-mono">
                <span className={`px-2 py-0.5 rounded text-xs ${TOOL_COLORS[selected.tool] || ""}`}>{selected.tool}</span>
                {selected.command}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2 overflow-y-auto">
              <div className="flex gap-4 text-xs text-muted-foreground">
                <span>Exit: <span className={selected.exit_code === 0 ? "text-green-400" : "text-red-400"}>{selected.exit_code}</span></span>
                {selected.duration && <span>Duration: {formatDuration(selected.duration)}</span>}
                <span>{formatDate(selected.created_at)}</span>
              </div>
              {selected.stdout && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1 uppercase">stdout</p>
                  <pre className="text-xs bg-black/50 rounded-md p-3 overflow-x-auto font-mono max-h-64 overflow-y-auto text-green-300 whitespace-pre-wrap">{selected.stdout}</pre>
                </div>
              )}
              {selected.stderr && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1 uppercase">stderr</p>
                  <pre className="text-xs bg-black/50 rounded-md p-3 overflow-x-auto font-mono max-h-64 overflow-y-auto text-red-300 whitespace-pre-wrap">{selected.stderr}</pre>
                </div>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
