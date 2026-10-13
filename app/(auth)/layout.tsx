import React from "react";
import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 p-4 md:p-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-2 text-center">
          <Link href="/" className="flex items-center space-x-2">
            <span className="text-2xl font-bold tracking-tight text-primary">
              AI HR Management
            </span>
          </Link>
          <p className="text-sm text-muted-foreground">
            Intelligent human resources, attendance, and team workspace
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
