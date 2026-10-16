import { assertAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { ProfileClient } from "./profile-client";

export default async function ProfilePage() {
  const actor = await assertAuth();

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      employee: {
        include: {
          department: true,
          manager: {
            include: {
              user: {
                select: {
                  name: true,
                  email: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!user) {
    notFound();
  }

  return <ProfileClient user={user as any} />;
}
