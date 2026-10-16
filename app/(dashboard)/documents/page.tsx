import { assertAuth } from "@/lib/auth/session";
import { listDocuments } from "@/lib/services/document-service";
import { DocumentsClient } from "./documents-client";

export default async function DocumentsPage() {
  const actor = await assertAuth();
  const documents = await listDocuments(actor);

  return <DocumentsClient documents={documents as any} currentUser={actor} />;
}
