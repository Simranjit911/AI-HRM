"use client";

import * as React from "react";
import Link from "next/link";
import { Role } from "@prisma/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { ChevronsUpDown, LogOut, Shield, User } from "lucide-react";
import { ROLE_LABELS } from "@/lib/authorization/rbac";
import { LogoutDialog } from "./logout-dialog";

interface UserMenuProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export function UserMenu({ user }: UserMenuProps) {
  const [logoutOpen, setLogoutOpen] = React.useState(false);
  const { state, isMobile } = useSidebar();
  const isCollapsed = state === "collapsed" && !isMobile;

  const initials = user.name
    ? user.name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  const roleLabel = ROLE_LABELS[user.role as Role] ?? "Employee";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            aria-label={`Open account menu for ${user.name}`}
            className="h-auto w-full justify-start gap-2.5 rounded-lg border border-transparent px-2 py-1.5 text-left text-sidebar-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-foreground group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!"
          >
            <Avatar className="size-7 shrink-0 border border-border/60">
              <AvatarFallback className="bg-primary/10 text-[10px] font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
              <span className="truncate text-xs font-semibold leading-tight">
                {user.name}
              </span>
              <span className="truncate text-[10px] font-medium text-sidebar-foreground/50">
                {roleLabel}
              </span>
            </span>
            <ChevronsUpDown className="ml-auto size-3.5 shrink-0 text-sidebar-foreground/40 group-data-[collapsible=icon]:hidden" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={isCollapsed ? "right" : "top"}
          align="start"
          sideOffset={8}
          className="w-60"
        >
          <div className="flex flex-col gap-1 px-2 py-2">
            <p className="truncate text-sm font-semibold leading-none">
              {user.name}
            </p>
            <p className="truncate text-xs leading-none text-muted-foreground">
              {user.email}
            </p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Shield className="size-3.5 text-primary" />
              {roleLabel}
            </p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/profile" className="cursor-pointer">
              <User className="size-3.5" />
              <span>View profile</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setLogoutOpen(true)}
            className="cursor-pointer text-destructive focus:text-destructive"
          >
            <LogOut className="size-3.5" />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <LogoutDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        userName={user.name}
      />
    </>
  );
}
