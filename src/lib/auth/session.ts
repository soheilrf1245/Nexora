import { headers } from "next/headers";

import { hasPermission, type Permission } from "@/config/permissions";
import { UnauthorizedError, ForbiddenError } from "@/lib/errors";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";

export type WorkspaceContext = {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
  };
  workspace: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    ownerId: string;
    timezone: string;
    logoFileId: string | null;
  };
  roleKey: string;
  roleName: string;
  permissions: Set<string>;
};

export async function getCurrentSession() {
  return auth.api.getSession({ headers: await headers() });
}

export async function requireUser() {
  const session = await getCurrentSession();
  if (!session?.user || session.user.deletedAt) {
    throw new UnauthorizedError();
  }
  return session;
}

export async function requireWorkspace(slug: string) {
  const session = await requireUser();
  const membership = await prisma.workspaceMember.findFirst({
    where: { userId: session.user.id, workspace: { slug, deletedAt: null } },
    include: {
      role: { include: { permissions: true } },
      workspace: true,
    },
  });
  if (!membership) {
    throw new ForbiddenError("به این فضای کاری دسترسی ندارید.");
  }
  const context: WorkspaceContext = {
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      image: session.user.image ?? null,
    },
    workspace: {
      id: membership.workspace.id,
      name: membership.workspace.name,
      slug: membership.workspace.slug,
      description: membership.workspace.description,
      ownerId: membership.workspace.ownerId,
      timezone: membership.workspace.timezone,
      logoFileId: membership.workspace.logoFileId,
    },
    roleKey: membership.role.key,
    roleName: membership.role.name,
    permissions: new Set(membership.role.permissions.map((item) => item.permissionKey)),
  };
  return context;
}

export function assertPermission(context: WorkspaceContext, permission: Permission) {
  if (!hasPermission(context.permissions, permission)) {
    throw new ForbiddenError();
  }
}

export async function requestMeta() {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  return {
    ipAddress: forwarded || headerList.get("x-real-ip"),
    userAgent: headerList.get("user-agent"),
  };
}
