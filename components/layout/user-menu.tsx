"use client";

import * as React from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { LogOut, User, Shield, Briefcase } from "lucide-react";
import { LogoutDialog } from "./logout-dialog";
import Link from "next/link";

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

  const initials = user.name
    ? user.name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  const roleLabel = user.role === "SYSTEM_ADMIN"
    ? "System Admin"
    : user.role === "MANAGER"
    ? "Manager"
    : "Employee";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="relative h-9 w-9 rounded-full p-0">
            <Avatar className="h-9 w-9 border border-border/60">
              <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xs">
                {initials}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-semibold leading-none">{user.name}</p>
              <p className="text-xs leading-none text-muted-foreground truncate">{user.email}</p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          
          <DropdownMenuItem disabled className="text-xs font-medium text-foreground/80">
            {user.role === "SYSTEM_ADMIN" ? (
              <Shield className="mr-2 h-3.5 w-3.5 text-primary" />
            ) : (
              <Briefcase className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
            )}
            <span>Role: {roleLabel}</span>
          </DropdownMenuItem>

          <DropdownMenuItem asChild>
            <Link href="/profile" className="cursor-pointer text-xs flex items-center">
              <User className="mr-2 h-3.5 w-3.5" />
              <span>Profile Settings</span>
            </Link>
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            onClick={() => setLogoutOpen(true)}
            className="cursor-pointer text-destructive focus:text-destructive text-xs"
          >
            <LogOut className="mr-2 h-4 w-4" />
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
