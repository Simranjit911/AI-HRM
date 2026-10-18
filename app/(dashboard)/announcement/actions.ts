"use server";

import { revalidatePath } from "next/cache";
import { AnnouncementAudience, Role } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import {
  createAnnouncement,
  updateAnnouncement,
  setAnnouncementActive,
} from "@/lib/services/announcement-service";
import { ActionResult, fail, ok } from "@/lib/action-result";

const AUDIENCES = new Set<string>(Object.values(AnnouncementAudience));

function parseAudience(value: FormDataEntryValue | null): AnnouncementAudience | undefined {
  const raw = typeof value === "string" ? value.trim() : "";
  return AUDIENCES.has(raw) ? (raw as AnnouncementAudience) : undefined;
}

function parseExpiresAt(value: FormDataEntryValue | null): Date | null {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return null;
  return new Date(`${raw}T23:59:59Z`);
}

function revalidateAnnouncementPaths() {
  revalidatePath("/announcement");
  revalidatePath("/dashboard");
  revalidatePath("/notifications");
}

export async function createAnnouncementAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.MANAGER, Role.SYSTEM_ADMIN);

    const title = String(formData.get("title") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    if (!title || !body) {
      return fail("Title and message are required");
    }

    await createAnnouncement(actor, {
      title,
      body,
      audience: parseAudience(formData.get("audience")),
      departmentId: (formData.get("departmentId") as string) || null,
      expiresAt: parseExpiresAt(formData.get("expiresAt")),
    });

    revalidateAnnouncementPaths();
    return ok(undefined, "Announcement published successfully");
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Failed to publish announcement"
    );
  }
}

export async function updateAnnouncementAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.MANAGER, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "").trim();
    if (!id) {
      return fail("Missing announcement ID");
    }

    const title = String(formData.get("title") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    if (!title || !body) {
      return fail("Title and message are required");
    }

    await updateAnnouncement(actor, id, {
      title,
      body,
      audience: parseAudience(formData.get("audience")),
      departmentId: (formData.get("departmentId") as string) || null,
      expiresAt: parseExpiresAt(formData.get("expiresAt")),
    });

    revalidateAnnouncementPaths();
    return ok(undefined, "Announcement updated successfully");
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Failed to update announcement"
    );
  }
}

export async function setAnnouncementActiveAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.MANAGER, Role.SYSTEM_ADMIN);
    const id = String(formData.get("id") ?? "").trim();
    const isActive = String(formData.get("isActive") ?? "") === "true";

    if (!id) {
      return fail("Missing announcement ID");
    }

    await setAnnouncementActive(actor, id, isActive);

    revalidateAnnouncementPaths();
    return ok(
      undefined,
      isActive ? "Announcement restored" : "Announcement archived"
    );
  } catch (error: unknown) {
    return fail(
      error instanceof Error
        ? error.message
        : "Failed to update announcement status"
    );
  }
}
