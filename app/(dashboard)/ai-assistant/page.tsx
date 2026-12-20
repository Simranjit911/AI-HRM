import { assertAuth } from "@/lib/auth/session"
import { listConversations } from "@/lib/services/chat-service"
import { ChatClient } from "@/app/(dashboard)/chat/chat-client"
import { withReadRetry } from "@/lib/db/read-retry"

export const metadata = {
  title: "AI Assistant | HR Portal",
  description: "Ask about HR policies, leave, attendance, and team records.",
}

export default async function AIAssistantPage() {
  const user = await assertAuth()
  const conversations = await withReadRetry("ai-assistant:conversations", () =>
    listConversations(user.id)
  )

  return (
    <div className="-m-4 flex h-[calc(100%_+_2rem)] min-h-0 w-[calc(100%_+_2rem)] flex-1 overflow-hidden md:-m-8 md:h-[calc(100%_+_4rem)] md:w-[calc(100%_+_4rem)]">
      <ChatClient
        initialConversations={conversations as any}
        currentUser={{
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        }}
      />
    </div>
  )
}
