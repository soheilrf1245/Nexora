import { prisma } from "@/lib/db/prisma";

export async function searchWorkspace(workspaceId: string, query: string) {
  const q = query.trim();
  if (q.length < 2) return { projects: [], tasks: [], members: [] };
  const [projects, tasks, members] = await Promise.all([
    prisma.project.findMany({
      where: {
        workspaceId,
        deletedAt: null,
        OR: [{ name: { contains: q } }, { description: { contains: q } }],
      },
      take: 8,
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, status: true },
    }),
    prisma.task.findMany({
      where: {
        workspaceId,
        deletedAt: null,
        OR: [{ title: { contains: q } }, { description: { contains: q } }],
      },
      take: 8,
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, status: true, projectId: true },
    }),
    prisma.workspaceMember.findMany({
      where: {
        workspaceId,
        OR: [{ user: { name: { contains: q } } }, { user: { email: { contains: q } } }],
      },
      take: 8,
      include: { user: { select: { id: true, name: true, email: true, image: true } }, role: true },
    }),
  ]);
  return { projects, tasks, members };
}
