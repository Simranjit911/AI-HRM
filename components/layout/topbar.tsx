"use client";

import { UserMenu } from "./user-menu";

interface TopbarProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export function Topbar({ user }: TopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border/60 bg-background/80 px-4 md:px-8 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold tracking-tight text-foreground md:hidden">
          AI HR Portal
        </span>
      </div>
      <div className="flex items-center gap-3">
        <UserMenu user={user} />
      </div>
    </header>
  );
}
