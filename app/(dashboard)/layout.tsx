import { requireAuth } from "@/lib/auth/session";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { getUnreadCount } from "@/lib/services/notification-service";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();
  const unreadCount = await getUnreadCount(user.id);

  return (
    <SidebarProvider defaultOpen={true}>
      <Sidebar role={user.role} />
      <SidebarInset className="min-w-0 h-svh overflow-hidden">
        <Topbar user={user} unreadCount={unreadCount} />
        <div className="flex-1 min-h-0 p-4 md:p-8 overflow-y-auto">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
