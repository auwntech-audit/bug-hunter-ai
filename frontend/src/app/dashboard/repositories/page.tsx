"use client";

import { useEffect, useState } from "react";
import { api, Repository, GithubRepo } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GitBranch, GitFork, Import, Search, Plus, Loader2, ExternalLink, Trash2, Bot, CheckCircle, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-400/10 text-yellow-400 border-yellow-400/20",
  cloning: "bg-blue-400/10 text-blue-400 border-blue-400/20 animate-pulse",
  ready: "bg-green-400/10 text-green-400 border-green-400/20",
  error: "bg-red-400/10 text-red-400 border-red-400/20",
};

export default function RepositoriesPage() {
  const [repos, setRepos] = useState<Repository[]>([]);
  const [ghRepos, setGhRepos] = useState<GithubRepo[]>([]);
  const [searchResults, setSearchResults] = useState<GithubRepo[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [importLoading, setImportLoading] = useState<string | null>(null);
  const [agentLoading, setAgentLoading] = useState<number | null>(null);
  const [provider, setProvider] = useState("groq");
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => { loadRepos(); }, []);

  async function loadRepos() {
    try {
      setLoading(true);
      const [local, gh] = await Promise.all([api.repos.list(), api.repos.github()]);
      setRepos(local);
      setGhRepos(gh);
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    try {
      const res = await api.repos.search(searchQuery);
      setSearchResults(res.items || []);
    } catch (e) {
      toast({ title: "Search failed", description: (e as Error).message, variant: "destructive" });
    }
  }

  async function handleImport(repo: GithubRepo) {
    const key = `${repo.owner.login}/${repo.name}`;
    setImportLoading(key);
    try {
      const [owner, name] = repo.full_name.split("/");
      await api.repos.import(owner, name);
      toast({ title: "Imported", description: `${repo.full_name} added to your workspace` });
      setOpen(false);
      loadRepos();
    } catch (e) {
      toast({ title: "Import failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setImportLoading(null);
    }
  }

  async function handleFork(repo: GithubRepo) {
    const key = `fork-${repo.owner.login}/${repo.name}`;
    setImportLoading(key);
    try {
      const [owner, name] = repo.full_name.split("/");
      await api.repos.fork(owner, name);
      toast({ title: "Forked", description: `${repo.full_name} forked to your account` });
      setOpen(false);
      loadRepos();
    } catch (e) {
      toast({ title: "Fork failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setImportLoading(null);
    }
  }

  async function runFullPipeline(repoId: number) {
    setAgentLoading(repoId);
    try {
      toast({ title: "Pipeline started", description: "Running clone → research → forge → trace → judge → report" });
      await api.agents.run({ agent_type: "full", repository_id: repoId, provider });
      toast({ title: "Pipeline complete!", description: "Check Findings and Reports pages" });
      loadRepos();
    } catch (e) {
      toast({ title: "Pipeline failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setAgentLoading(null);
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.repos.delete(id);
      setRepos((prev) => prev.filter((r) => r.id !== id));
      toast({ title: "Deleted", description: "Repository removed" });
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    }
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Repositories</h1>
          <p className="text-muted-foreground">Manage and audit smart contract repositories</p>
        </div>
        <div className="flex gap-3">
          <Select value={provider} onValueChange={setProvider}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="AI Provider" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="groq">Groq</SelectItem>
              <SelectItem value="gemini">Gemini</SelectItem>
              <SelectItem value="openrouter">OpenRouter</SelectItem>
            </SelectContent>
          </Select>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="w-4 h-4" /> Add Repository</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Add Repository</DialogTitle>
              </DialogHeader>
              <Tabs defaultValue="github">
                <TabsList className="mb-4">
                  <TabsTrigger value="github">Your GitHub Repos</TabsTrigger>
                  <TabsTrigger value="search">Search GitHub</TabsTrigger>
                </TabsList>
                <TabsContent value="github" className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {ghRepos.map((repo) => (
                    <div key={repo.id} className="flex items-center justify-between p-3 border border-border rounded-lg hover:bg-accent/50 transition-colors">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{repo.full_name}</p>
                        <p className="text-xs text-muted-foreground truncate">{repo.description || "No description"}</p>
                        <div className="flex gap-2 mt-1">
                          {repo.language && <span className="text-xs text-muted-foreground">{repo.language}</span>}
                          {repo.fork && <Badge variant="outline" className="text-xs">Fork</Badge>}
                        </div>
                      </div>
                      <div className="flex gap-2 ml-3 shrink-0">
                        <Button size="sm" variant="outline" className="gap-1 text-xs"
                          disabled={!!importLoading}
                          onClick={() => handleFork(repo)}>
                          {importLoading === `fork-${repo.owner.login}/${repo.name}` ? <Loader2 className="w-3 h-3 animate-spin" /> : <GitFork className="w-3 h-3" />}
                          Fork
                        </Button>
                        <Button size="sm" className="gap-1 text-xs"
                          disabled={!!importLoading}
                          onClick={() => handleImport(repo)}>
                          {importLoading === `${repo.owner.login}/${repo.name}` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Import className="w-3 h-3" />}
                          Import
                        </Button>
                      </div>
                    </div>
                  ))}
                </TabsContent>
                <TabsContent value="search" className="space-y-4">
                  <form onSubmit={handleSearch} className="flex gap-2">
                    <Input placeholder="Search GitHub repositories..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="flex-1" />
                    <Button type="submit" size="sm" className="gap-2"><Search className="w-4 h-4" /> Search</Button>
                  </form>
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {searchResults.map((repo) => (
                      <div key={repo.id} className="flex items-center justify-between p-3 border border-border rounded-lg hover:bg-accent/50 transition-colors">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{repo.full_name}</p>
                          <p className="text-xs text-muted-foreground truncate">{repo.description}</p>
                          <p className="text-xs text-muted-foreground">⭐ {repo.stargazers_count}</p>
                        </div>
                        <div className="flex gap-2 ml-3">
                          <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={() => handleFork(repo)}>
                            <GitFork className="w-3 h-3" /> Fork
                          </Button>
                          <Button size="sm" className="gap-1 text-xs" onClick={() => handleImport(repo)}>
                            <Import className="w-3 h-3" /> Import
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-36 bg-card border border-border rounded-lg animate-pulse" />)}
        </div>
      ) : repos.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <GitBranch className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p>No repositories yet. Import one to get started.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {repos.map((repo) => (
            <Card key={repo.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <CardTitle className="text-base">{repo.full_name}</CardTitle>
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${STATUS_COLORS[repo.status] || ""}`}>
                        {repo.status}
                      </span>
                      {repo.is_forked && <Badge variant="outline" className="text-xs">Forked</Badge>}
                      {repo.language && <Badge variant="secondary" className="text-xs">{repo.language}</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{repo.description || "No description"}</p>
                    <p className="text-xs text-muted-foreground mt-2">{formatDate(repo.created_at)}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button variant="outline" size="sm" asChild>
                      <a href={repo.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </Button>
                    <Button
                      size="sm"
                      className="gap-2"
                      disabled={agentLoading === repo.id}
                      onClick={() => runFullPipeline(repo.id)}
                    >
                      {agentLoading === repo.id ? (
                        <><Loader2 className="w-3 h-3 animate-spin" /> Running...</>
                      ) : (
                        <><Bot className="w-3 h-3" /> Run AI Pipeline</>
                      )}
                    </Button>
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => handleDelete(repo.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
