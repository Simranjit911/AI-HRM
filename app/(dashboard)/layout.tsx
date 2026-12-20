import { requireAuth } from "@/lib/auth/session"
import { Sidebar } from "@/components/layout/sidebar"
import { Topbar } from "@/components/layout/topbar"
import { getUnreadCount } from "@/lib/services/notification-service"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { withReadRetry } from "@/lib/db/read-retry"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await requireAuth()
  const unreadCount = await withReadRetry("layout:unread-count", () =>
    getUnreadCount(user.id)
  ).catch((error: unknown) => {
    console.error("[layout] notification count unavailable", error)
    return 0
  })

  return (
    <SidebarProvider defaultOpen={true}>
      <Sidebar user={user} />
      <SidebarInset className="h-svh min-w-0 overflow-hidden">
        <Topbar user={user} unreadCount={unreadCount} />
        <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
