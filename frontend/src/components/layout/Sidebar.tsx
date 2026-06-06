"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Bug,
  GitBranch,
  AlertTriangle,
  Terminal,
  FileText,
  Scale,
  Send,
  LayoutDashboard,
  Bot,
  LogOut,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/dashboard/repositories", icon: GitBranch, label: "Repositories" },
  { href: "/dashboard/findings", icon: AlertTriangle, label: "Findings" },
  { href: "/dashboard/traces", icon: Terminal, label: "Traces" },
  { href: "/dashboard/sandbox", icon: Bot, label: "Sandbox" },
  { href: "/dashboard/triage", icon: Scale, label: "Triage" },
  { href: "/dashboard/reports", icon: FileText, label: "Reports" },
  { href: "/dashboard/submissions", icon: Send, label: "Submissions" },
];

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();

  return (
    <div className="flex flex-col h-full w-64 bg-sidebar border-r border-sidebar-border">
      <div className="flex items-center gap-3 p-6 border-b border-sidebar-border">
        <Bug className="w-7 h-7 text-blue-400 shrink-0" />
        <div>
          <h1 className="font-bold text-sm text-sidebar-foreground">Bug Hunter AI</h1>
          <p className="text-xs text-muted-foreground">Smart Contract Security</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map(({ href, icon: Icon, label }) => {
          const isActive = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-primary/20 text-sidebar-primary border border-sidebar-primary/30"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-sidebar-border space-y-3">
        {session?.user && (
          <div className="flex items-center gap-3 px-2">
            <Avatar className="w-8 h-8">
              <AvatarImage src={session.user.image || ""} />
              <AvatarFallback className="text-xs">
                {session.user.name?.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-sidebar-foreground truncate">
                {session.user.name}
              </p>
              <p className="text-xs text-muted-foreground truncate">{session.user.email}</p>
            </div>
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive"
          onClick={() => signOut({ callbackUrl: "/" })}
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </Button>
      </div>
    </div>
  );
}
