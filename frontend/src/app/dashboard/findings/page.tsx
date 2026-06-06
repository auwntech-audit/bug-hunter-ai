"use client";

import { useEffect, useState } from "react";
import { api, Finding } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle, Search, FileCode, Wrench, Copy, ChevronRight } from "lucide-react";
import { cn, formatDate, severityColor, statusColor, truncate } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export default function FindingsPage() {
  const [findings, setFindings] = useState<Finding[]>([]);
  const [filtered, setFiltered] = useState<Finding[]>([]);
  const [selected, setSelected] = useState<Finding | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const { toast } = useToast();

  useEffect(() => { loadFindings(); }, []);

  useEffect(() => {
    let f = findings;
    if (search) f = f.filter((x) => x.title.toLowerCase().includes(search.toLowerCase()) || x.description?.toLowerCase().includes(search.toLowerCase()));
    if (severityFilter !== "all") f = f.filter((x) => x.severity === severityFilter);
    if (statusFilter !== "all") f = f.filter((x) => x.status === statusFilter);
    setFiltered(f);
  }, [findings, search, severityFilter, statusFilter]);

  async function loadFindings() {
    try {
      const data = await api.findings.list();
      setFindings(data);
      setFiltered(data);
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function updateStatus(id: number, status: string) {
    try {
      await api.findings.update(id, { status } as Partial<Finding>);
      setFindings((prev) => prev.map((f) => f.id === id ? { ...f, status } : f));
      toast({ title: "Updated", description: `Status changed to ${status}` });
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    }
  }

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Findings</h1>
        <p className="text-muted-foreground">{filtered.length} of {findings.length} findings</p>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search findings..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Severity" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Severities</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="informational">Info</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="confirmed">Confirmed</SelectItem>
            <SelectItem value="false_positive">False Positive</SelectItem>
            <SelectItem value="duplicate">Duplicate</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-24 bg-card border rounded-lg animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <AlertTriangle className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p>No findings found.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((f) => (
            <Card key={f.id} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setSelected(f)}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      {f.severity && (
                        <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full border uppercase", severityColor(f.severity))}>
                          {f.severity}
                        </span>
                      )}
                      <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full border", statusColor(f.status))}>
                        {f.status.replace("_", " ")}
                      </span>
                      {f.is_duplicate && <Badge variant="outline" className="text-xs">Duplicate</Badge>}
                      {f.tool && <Badge variant="secondary" className="text-xs gap-1"><Wrench className="w-2.5 h-2.5" />{f.tool}</Badge>}
                    </div>
                    <h3 className="font-semibold text-sm">{f.title}</h3>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{f.description}</p>
                    {f.file_path && (
                      <p className="text-xs text-blue-400 mt-1 flex items-center gap-1">
                        <FileCode className="w-3 h-3" />
                        {truncate(f.file_path, 60)}{f.line_number ? `:${f.line_number}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <p className="text-xs text-muted-foreground">{formatDate(f.created_at)}</p>
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        {selected && (
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-base pr-8">{selected.title}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="flex gap-2 flex-wrap">
                {selected.severity && <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full border uppercase", severityColor(selected.severity))}>{selected.severity}</span>}
                <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full border", statusColor(selected.status))}>{selected.status}</span>
                {selected.tool && <Badge variant="secondary" className="text-xs">{selected.tool}</Badge>}
                {selected.category && <Badge variant="outline" className="text-xs">{selected.category}</Badge>}
              </div>

              {selected.description && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1 uppercase">Description</p>
                  <p className="text-sm">{selected.description}</p>
                </div>
              )}

              {selected.file_path && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1 uppercase">Location</p>
                  <p className="text-sm text-blue-400 font-mono">{selected.file_path}{selected.line_number ? `:${selected.line_number}` : ""}</p>
                </div>
              )}

              {selected.code_snippet && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1 uppercase">Code Snippet</p>
                  <pre className="text-xs bg-muted rounded-md p-3 overflow-x-auto font-mono">{selected.code_snippet}</pre>
                </div>
              )}

              {selected.triage_verdict && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1 uppercase">Triage Verdict</p>
                  <p className="text-sm">{selected.triage_verdict}</p>
                </div>
              )}

              <div className="flex gap-2 pt-2 border-t border-border">
                <Button size="sm" variant="outline" onClick={() => updateStatus(selected.id, "confirmed")}>Mark Confirmed</Button>
                <Button size="sm" variant="outline" onClick={() => updateStatus(selected.id, "false_positive")}>False Positive</Button>
                <Button size="sm" variant="outline" onClick={() => updateStatus(selected.id, "open")}>Reopen</Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
