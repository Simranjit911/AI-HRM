"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";
import { NAV_GROUPS, NavItem } from "./nav-items";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/app/(auth)/actions";
import {
  LayoutDashboard,
  UserPlus,
  Users,
  Calendar,
  FileText,
  Bell,
  ShieldCheck,
  Clock,
  Sparkles,
  LogOut,
  Layers,
} from "lucide-react";

interface SidebarProps {
  user?: {
    id?: string;
    name?: string;
    email?: string;
    role: Role;
  };
  role?: Role;
}

export function Sidebar({ user, role: propRole }: SidebarProps) {
  const pathname = usePathname();
  const effectiveRole = user?.role || propRole || Role.EMPLOYEE;
  const groups = NAV_GROUPS[effectiveRole] || [];

  const renderIcon = (name: NavItem["iconName"]) => {
    const iconProps = { className: "h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-105" };
    switch (name) {
      case "LayoutDashboard":
        return <LayoutDashboard {...iconProps} />;
      case "UserPlus":
        return <UserPlus {...iconProps} />;
      case "Users":
        return <Users {...iconProps} />;
      case "Calendar":
        return <Calendar {...iconProps} />;
      case "FileText":
        return <FileText {...iconProps} />;
      case "Bell":
        return <Bell {...iconProps} />;
      case "Clock":
        return <Clock {...iconProps} />;
      case "Sparkles":
        return <Sparkles {...iconProps} />;
      case "ShieldCheck":
        return <ShieldCheck {...iconProps} />;
      default:
        return <LayoutDashboard {...iconProps} />;
    }
  };

  const userInitials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "HR";

  return (
    <aside className="hidden md:flex w-64 flex-col border-r border-border/60 bg-card/40 backdrop-blur-sm min-h-screen">
      {/* Brand Header */}
      <div className="flex h-16 items-center border-b border-border/60 px-5 gap-3">
        <Link
          href="/dashboard"
          className="group flex items-center gap-3 transition-opacity hover:opacity-90"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary shadow-xs group-hover:bg-primary/15 transition-colors">
            <Layers className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-tight text-foreground leading-tight">
              AI HR Portal
            </span>
            <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5 leading-tight mt-0.5">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Enterprise Hub
            </span>
          </div>
        </Link>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {groups.map((group, groupIdx) => (
          <div key={groupIdx} className="space-y-1">
            {group.label && (
              <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                {group.label}
              </div>
            )}
            <nav className="space-y-1">
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
                      isActive
                        ? "bg-primary/10 text-primary font-semibold shadow-xs"
                        : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                    )}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-primary" />
                    )}
                    <span
                      className={cn(
                        "transition-colors",
                        isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                      )}
                    >
                      {renderIcon(item.iconName)}
                    </span>
                    <span className="truncate">{item.title}</span>
                    {item.badge && (
                      <span className="ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-primary/15 text-primary">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}

        {/* Phase 1 Status Widget */}
        <div className="pt-2">
          <div className="rounded-xl border border-border/50 bg-muted/30 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Security & RBAC
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Active
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Invite-only registration enabled. Zero client-input roles.
            </p>
          </div>
        </div>
      </div>

      {/* User Footer Profile */}
      {user?.name && (
        <div className="border-t border-border/60 p-3 bg-muted/20">
          <div className="flex items-center justify-between gap-2 rounded-lg p-2 hover:bg-muted/50 transition-colors">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 border border-primary/20 text-xs font-semibold text-primary">
                {userInitials}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-foreground truncate">
                  {user.name}
                </span>
                <span className="text-[11px] text-muted-foreground truncate">
                  {user.email || "Signed in"}
                </span>
              </div>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                title="Log out"
                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
}
