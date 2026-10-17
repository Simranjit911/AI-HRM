import { assertAuth } from "@/lib/auth/session";
import { listConversations } from "@/lib/services/chat-service";
import { ChatClient } from "./chat-client";

export const metadata = {
  title: "AI HR Assistant | HR Management",
  description: "Secure, role-aware AI Assistant for document question answering, leave, and attendance.",
};

export default async function ChatPage() {
  const user = await assertAuth();
  const conversations = await listConversations(user.id);

  return (
    <div className="-m-4 md:-m-8 flex h-[calc(100vh-4rem)] w-[calc(100%+2rem)] md:w-[calc(100%+4rem)] overflow-hidden">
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
