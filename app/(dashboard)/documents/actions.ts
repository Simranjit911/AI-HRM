"use server"

import { revalidatePath } from "next/cache"
import { DocumentVisibility } from "@prisma/client"
import { assertAuth } from "@/lib/auth/session"
import {
  uploadDocument,
  replaceDocument,
  softDeleteDocument,
} from "@/lib/services/document-service"
import { ActionResult, fail, ok } from "@/lib/action-result"

export async function uploadDocumentAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertAuth()
    const file = formData.get("file") as File
    const title = formData.get("title") as string
    const description = (formData.get("description") as string) || null
    const category = (formData.get("category") as string) || "General"
    const visibility =
      (formData.get("visibility") as DocumentVisibility) ||
      DocumentVisibility.ALL_EMPLOYEES
    const tagsString = (formData.get("tags") as string) || ""
    const tags = tagsString
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)

    if (!file || !title) {
      return fail("Choose a file and enter a title.")
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    await uploadDocument(actor, {
      file: {
        name: file.name,
        type: file.type,
        size: file.size,
        buffer,
      },
      title,
      description,
      category,
      tags,
      visibility,
    })

    revalidatePath("/documents")
    return ok(undefined, "Document uploaded")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not upload document."
    )
  }
}

export async function replaceDocumentAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertAuth()
    const documentId = formData.get("documentId") as string
    const file = formData.get("file") as File

    if (!documentId || !file) {
      return fail("Select a document and a replacement file.")
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    await replaceDocument(actor, documentId, {
      file: {
        name: file.name,
        type: file.type,
        size: file.size,
        buffer,
      },
    })

    revalidatePath("/documents")
    return ok(undefined, "Document version replaced")
  } catch (error: unknown) {
    return fail(
      error instanceof Error
        ? error.message
        : "Could not replace document version."
    )
  }
}

export async function deleteDocumentAction(
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertAuth()
    const documentId = formData.get("documentId") as string
    if (!documentId) return fail("Select a document.")

    await softDeleteDocument(actor, documentId)

    revalidatePath("/documents")
    return ok(undefined, "Document deleted")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not delete document."
    )
  }
}
