"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Shield, Bug, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signIn } from "next-auth/react";

export default function HomePage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") {
      router.push("/dashboard");
    }
  }, [status, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      <div className="max-w-3xl w-full text-center space-y-8">
        <div className="flex justify-center">
          <div className="relative">
            <div className="absolute inset-0 blur-3xl bg-blue-500/20 rounded-full" />
            <Bug className="relative w-20 h-20 text-blue-400" />
          </div>
        </div>

        <div className="space-y-4">
          <h1 className="text-5xl font-bold tracking-tight">
            <span className="text-white">Bug Hunter</span>{" "}
            <span className="text-blue-400">AI</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-xl mx-auto">
            AI-powered smart contract security workspace. Hunt bugs, analyze vulnerabilities,
            and generate professional bug bounty reports.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-6 my-8">
          {[
            { icon: Shield, title: "AI Agents", desc: "6 specialized AI agents for complete audit pipeline" },
            { icon: Bug, title: "Deep Analysis", desc: "Forge, Slither & Semgrep powered vulnerability detection" },
            { icon: Zap, title: "Auto Reports", desc: "AI-generated professional bug bounty reports" },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="bg-card border border-border rounded-lg p-5 text-left space-y-2">
              <Icon className="w-6 h-6 text-blue-400" />
              <h3 className="font-semibold text-sm">{title}</h3>
              <p className="text-xs text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>

        <Button
          size="lg"
          className="gap-3 text-base px-8 py-6"
          onClick={() => signIn("github", { callbackUrl: "/dashboard" })}
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 0C4.477 0 0 4.484 0 10.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0110 4.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.203 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0020 10.017C20 4.484 15.522 0 10 0z" clipRule="evenodd" />
          </svg>
          Connect with GitHub
        </Button>

        <p className="text-xs text-muted-foreground">
          Requires GitHub OAuth to import and analyze repositories
        </p>
      </div>
    </div>
  );
}
