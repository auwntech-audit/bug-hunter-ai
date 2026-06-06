"use client";

import { useEffect, useState } from "react";
import { api, Finding } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Scale, CheckCircle2, XCircle, Copy, AlertTriangle, Loader2 } from "lucide-react";
import { cn, severityColor, truncate, formatDate } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export default function TriagePage() {
  const [findings, setFindings] = useState<Finding[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<number | null>(null);
  const { toast } = useToast();

  useEffect(() => { loadFindings(); }, []);

  async function loadFindings() {
    try {
      const data = await api.triage.list();
      setFindings(data);
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function handleVerdict(id: number, verdict: string, severity?: string) {
    setProcessing(id);
    try {
      const updated = await api.triage.verdict(id, { verdict, severity });
      setFindings((prev) => prev.filter((f) => f.id !== id));
      toast({ title: "Verdict recorded", description: `Finding marked as ${verdict}` });
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    } finally {
      setProcessing(null);
    }
  }

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Triage</h1>
        <p className="text-muted-foreground">{findings.length} findings pending triage</p>
      </div>

      {loading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-40 bg-card border rounded-lg animate-pulse" />)}</div>
      ) : findings.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Scale className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="font-medium">All caught up!</p>
          <p className="text-sm mt-1">No findings pending triage. Run agents to generate new findings.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {findings.map((f) => (
            <Card key={f.id} className={cn("border-l-4", {
              "border-l-red-500": f.severity === "critical",
              "border-l-orange-500": f.severity === "high",
              "border-l-yellow-500": f.severity === "medium",
              "border-l-blue-500": f.severity === "low",
              "border-l-gray-500": !f.severity || f.severity === "informational",
            })}>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      {f.severity && (
                        <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full border uppercase", severityColor(f.severity))}>
                          {f.severity}
                        </span>
                      )}
                      {f.tool && <Badge variant="secondary" className="text-xs">{f.tool}</Badge>}
                      {f.category && <Badge variant="outline" className="text-xs">{f.category}</Badge>}
                    </div>
                    <h3 className="font-semibold">{f.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-3">{f.description}</p>
                    {f.file_path && (
                      <p className="text-xs text-blue-400 mt-2 font-mono">
                        {truncate(f.file_path, 70)}{f.line_number ? `:${f.line_number}` : ""}
                      </p>
                    )}
                  </div>
                </div>

                {f.code_snippet && (
                  <pre className="text-xs bg-muted/50 rounded p-3 overflow-x-auto font-mono max-h-32 overflow-y-auto">{f.code_snippet}</pre>
                )}

                <div className="flex items-center gap-2 pt-2 border-t border-border flex-wrap">
                  <span className="text-xs text-muted-foreground mr-2">Verdict:</span>
                  <Button size="sm" className="gap-1.5 bg-green-600 hover:bg-green-700 text-white"
                    disabled={processing === f.id}
                    onClick={() => handleVerdict(f.id, "confirmed")}>
                    {processing === f.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                    Confirm
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1.5"
                    disabled={processing === f.id}
                    onClick={() => handleVerdict(f.id, "false_positive")}>
                    <XCircle className="w-3 h-3" /> False Positive
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1.5"
                    disabled={processing === f.id}
                    onClick={() => handleVerdict(f.id, "duplicate")}>
                    <Copy className="w-3 h-3" /> Duplicate
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
