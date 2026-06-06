"use client";

import { useEffect, useState, useRef } from "react";
import { api, Repository, SandboxResult } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Terminal, Play, Hammer, TestTube, Bug, Search, Loader2 } from "lucide-react";
import { formatDuration } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export default function SandboxPage() {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<string>("");
  const [command, setCommand] = useState("");
  const [output, setOutput] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [toolLoading, setToolLoading] = useState<string | null>(null);
  const outputRef = useRef<HTMLPreElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    api.repos.list()
      .then((data) => setRepos(data.filter((r) => r.status === "ready")))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output]);

  function appendOutput(result: SandboxResult, label: string) {
    const separator = `\n${"=".repeat(60)}\n[${label}] exit: ${result.exitCode} | ${formatDuration(result.duration)}\n${"=".repeat(60)}\n`;
    setOutput((prev) => prev + separator + (result.stdout || "") + (result.stderr ? `\n[stderr]\n${result.stderr}` : ""));
  }

  async function runCommand(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRepo || !command.trim()) return;
    setLoading(true);
    try {
      const result = await api.sandbox.execute(parseInt(selectedRepo), command);
      appendOutput(result, `$ ${command}`);
      setCommand("");
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function runTool(tool: string) {
    if (!selectedRepo) {
      toast({ title: "Select a repository first", variant: "destructive" });
      return;
    }
    setToolLoading(tool);
    const repoId = parseInt(selectedRepo);
    try {
      let result: SandboxResult;
      switch (tool) {
        case "forge-build": result = await api.sandbox.forgeBuild(repoId); break;
        case "forge-test": result = await api.sandbox.forgeTest(repoId); break;
        case "slither": result = await api.sandbox.slither(repoId); break;
        case "semgrep": result = await api.sandbox.semgrep(repoId); break;
        default: throw new Error("Unknown tool");
      }
      appendOutput(result, tool);
    } catch (e) {
      toast({ title: `${tool} failed`, description: (e as Error).message, variant: "destructive" });
    } finally {
      setToolLoading(null);
    }
  }

  return (
    <div className="p-8 space-y-6 h-full flex flex-col">
      <div>
        <h1 className="text-3xl font-bold">Sandbox</h1>
        <p className="text-muted-foreground">Execute security tools and terminal commands</p>
      </div>

      <div className="flex gap-3">
        <Select value={selectedRepo} onValueChange={setSelectedRepo}>
          <SelectTrigger className="w-64">
            <SelectValue placeholder="Select repository..." />
          </SelectTrigger>
          <SelectContent>
            {repos.map((r) => (
              <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex gap-2">
          {[
            { key: "forge-build", icon: Hammer, label: "Forge Build" },
            { key: "forge-test", icon: TestTube, label: "Forge Test" },
            { key: "slither", icon: Bug, label: "Slither" },
            { key: "semgrep", icon: Search, label: "Semgrep" },
          ].map(({ key, icon: Icon, label }) => (
            <Button
              key={key}
              size="sm"
              variant="outline"
              className="gap-2"
              disabled={!!toolLoading || !selectedRepo}
              onClick={() => runTool(key)}
            >
              {toolLoading === key ? <Loader2 className="w-3 h-3 animate-spin" /> : <Icon className="w-3 h-3" />}
              {label}
            </Button>
          ))}
        </div>
      </div>

      <Card className="flex-1 flex flex-col min-h-0">
        <CardHeader className="py-3 px-4 border-b border-border flex-shrink-0">
          <CardTitle className="text-sm flex items-center gap-2 text-muted-foreground font-normal">
            <Terminal className="w-4 h-4" />
            Terminal Output
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 flex-1 min-h-0">
          <pre
            ref={outputRef}
            className="terminal text-xs p-4 h-full min-h-64 max-h-[50vh] overflow-y-auto whitespace-pre-wrap font-mono leading-relaxed"
          >
            {output || "Select a repository and run a command or tool..."}
          </pre>
        </CardContent>
      </Card>

      <form onSubmit={runCommand} className="flex gap-2">
        <div className="flex items-center gap-2 flex-1 bg-muted rounded-md border border-border px-3">
          <span className="text-muted-foreground text-sm font-mono">$</span>
          <Input
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder="Enter command (e.g. forge build, ls -la, git log)"
            className="border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 font-mono"
            disabled={loading}
          />
        </div>
        <Button type="submit" disabled={loading || !selectedRepo} className="gap-2">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          Run
        </Button>
      </form>
    </div>
  );
}
