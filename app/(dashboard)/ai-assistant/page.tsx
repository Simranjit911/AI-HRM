import { assertAuth } from "@/lib/auth/session";
import { listConversations } from "@/lib/services/chat-service";
import { ChatClient } from "@/app/(dashboard)/chat/chat-client";

export const metadata = {
  title: "AI HR Assistant | HR Management",
  description: "Secure, role-aware AI Assistant for document question answering, leave, and attendance.",
};

export default async function AIAssistantPage() {
  const user = await assertAuth();
  const conversations = await listConversations(user.id);

  return (
    <div className="-m-4 md:-m-8 flex flex-1 h-[calc(100%_+_2rem)] md:h-[calc(100%_+_4rem)] w-[calc(100%_+_2rem)] md:w-[calc(100%_+_4rem)] min-h-0 overflow-hidden">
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
  );
}
