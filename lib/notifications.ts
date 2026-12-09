import "server-only";

import { prisma } from "@/lib/prisma";
import type { NotificationType } from "@/src/generated/prisma/client";

export async function notifyUsers(
  userIds: string[],
  data: {
    title: string;
    message: string;
    link?: string;
    type?: NotificationType;
  },
) {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];

  if (uniqueIds.length === 0) return;

  await prisma.notification.createMany({
    data: uniqueIds.map((userId) => ({
      userId,
      title: data.title,
      message: data.message,
      link: data.link ?? null,
      type: data.type ?? "INFO",
    })),
  });
}

export async function notifyStaff(data: {
  title: string;
  message: string;
  link?: string;
  type?: NotificationType;
}) {
  const staff = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { in: ["ADMIN", "WARDEN"] },
    },
    select: { id: true },
  });

  await notifyUsers(
    staff.map((user) => user.id),
    data,
  );
}
