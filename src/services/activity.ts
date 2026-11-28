import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/db/prisma";

export async function recordActivity(
  db: Prisma.TransactionClient | typeof prisma,
  input: {
    workspaceId: string;
    actorId?: string | null;
    type: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Prisma.InputJsonValue;
  },
) {
  await db.activityLog.create({
    data: {
      workspaceId: input.workspaceId,
      actorId: input.actorId ?? null,
      type: input.type,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata,
    },
  });
}
