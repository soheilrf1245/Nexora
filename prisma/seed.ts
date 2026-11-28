import "dotenv/config";

import { hashPassword } from "better-auth/crypto";

import { ALL_PERMISSIONS } from "../src/config/permissions";
import { prisma } from "../src/lib/db/prisma";
import { closeRedis } from "../src/lib/redis";
import type { WorkspaceContext } from "../src/lib/auth/session";
import { addComment } from "../src/services/comments";
import { notifyUsers } from "../src/services/notifications";
import { createProject } from "../src/services/projects";
import { createTask, ensureLabel } from "../src/services/tasks";
import { createWorkspace } from "../src/services/workspaces";

const DEMO_PASSWORD = "Demo1234!";

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.SEED_ALLOW !== "true") {
    throw new Error("Seed is refused in production unless SEED_ALLOW=true");
  }

  const owner = await ensureUser("demo@nexora.local", "کاربر نمونه");
  const member = await ensureUser("member@nexora.local", "عضو نمونه");
  const viewer = await ensureUser("viewer@nexora.local", "بیننده نمونه");

  let workspace = await prisma.workspace.findUnique({ where: { slug: "demo" } });
  if (!workspace) {
    workspace = await createWorkspace(owner.id, {
      name: "تیم نمونه",
      slug: "demo",
      description: "فضای کاری نمونه برای آشنایی با Nexora",
    });
  }

  await ensureMembership(workspace.id, member.id, "MEMBER");
  await ensureMembership(workspace.id, viewer.id, "VIEWER");

  const existingProject = await prisma.project.findFirst({ where: { workspaceId: workspace.id, deletedAt: null } });
  if (existingProject) {
    console.log("Seed data already exists.");
    return;
  }

  const context = await contextFor(owner.id, workspace.id);
  const project = await createProject(context, {
    name: "انتشار نسخه اول",
    description: "کارهای آماده برای شروع یک محصول.",
    template: "software",
    color: "#0f766e",
    memberIds: [member.id, viewer.id],
  });
  const design = await ensureLabel(workspace.id, "طراحی", "#b45309");
  const task = await createTask(context, {
    projectId: project.id,
    title: "بازبینی تجربه دعوت",
    description: "مسیر دعوت، پذیرش و رد باید برای عضو تازه‌وارد روشن باشد.",
    priority: "HIGH",
    assigneeId: member.id,
    labelIds: [design.id],
    dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
  });
  await addComment(context, {
    taskId: task.id,
    body: "این دیدگاه نمونه است و از پایگاه داده خوانده می‌شود.",
    mentionIds: [member.id],
  });
  await notifyUsers({
    userIds: [owner.id],
    workspaceId: workspace.id,
    type: "WORKSPACE_ACTIVITY",
    title: "فضای نمونه آماده است",
    body: "می‌توانید پروژه‌ها و کارها را بررسی کنید.",
    href: `/w/${workspace.slug}`,
  });
  console.log("Seed completed. Login: demo@nexora.local / Demo1234!");
}

async function ensureUser(email: string, name: string) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing;
  const id = crypto.randomUUID();
  const password = await hashPassword(DEMO_PASSWORD);
  const user = await prisma.user.create({
    data: {
      id,
      name,
      email,
      emailVerified: true,
      timezone: "Asia/Tehran",
      locale: "fa",
      theme: "system",
    },
  });
  await prisma.account.create({
    data: {
      id: crypto.randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password,
    },
  });
  return user;
}

async function ensureMembership(workspaceId: string, userId: string, roleKey: "MEMBER" | "VIEWER") {
  const current = await prisma.workspaceMember.findUnique({ where: { workspaceId_userId: { workspaceId, userId } } });
  if (current) return;
  const role = await prisma.role.findUniqueOrThrow({ where: { workspaceId_key: { workspaceId, key: roleKey } } });
  await prisma.workspaceMember.create({ data: { workspaceId, userId, roleId: role.id } });
}

async function contextFor(userId: string, workspaceId: string): Promise<WorkspaceContext> {
  const [user, workspace] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId } }),
  ]);
  return {
    user: { id: user.id, name: user.name, email: user.email, image: user.image },
    workspace: {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      description: workspace.description,
      ownerId: workspace.ownerId,
      timezone: workspace.timezone,
      logoFileId: workspace.logoFileId,
    },
    roleKey: "OWNER",
    roleName: "مالک",
    permissions: new Set(ALL_PERMISSIONS),
  };
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await closeRedis();
    await prisma.$disconnect();
  });
