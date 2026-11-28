import "dotenv/config";

import { randomUUID } from "node:crypto";

import { afterAll, describe, expect, it } from "vitest";

import { prisma } from "../../src/lib/db/prisma";
import { NotFoundError } from "../../src/lib/errors";
import { wouldCreateCycle } from "../../src/modules/tasks/cycle";
import { getProject } from "../../src/services/projects";
import { createWorkspace } from "../../src/services/workspaces";

const enabled = Boolean(process.env.DATABASE_URL);
const describeDb = enabled ? describe : describe.skip;

describeDb("tenant isolation", () => {
  const suffix = randomUUID().slice(0, 8);
  const ids: string[] = [];

  afterAll(async () => {
    if (!enabled) return;
    await prisma.workspace.updateMany({ where: { id: { in: ids } }, data: { deletedAt: new Date() } });
    await prisma.$disconnect();
  });

  it("does not return another workspace project by id", async () => {
    const first = await user(`owner-a-${suffix}@${suffix}.test`);
    const second = await user(`owner-b-${suffix}@${suffix}.test`);
    const workspaceA = await createWorkspace(first, { name: "فضای الف", slug: `iso-a-${suffix}` });
    const workspaceB = await createWorkspace(second, { name: "فضای ب", slug: `iso-b-${suffix}` });
    ids.push(workspaceA.id, workspaceB.id);
    const project = await prisma.project.create({
      data: {
        workspaceId: workspaceB.id,
        name: "پروژه محرمانه",
        ownerId: second,
        status: "ACTIVE",
      },
    });
    await expect(getProject(workspaceA.id, project.id)).rejects.toBeInstanceOf(NotFoundError);
    const visible = await prisma.project.findFirst({ where: { id: project.id, workspaceId: workspaceA.id } });
    expect(visible).toBeNull();
  });

  it("keeps dependency cycle detection independent from stored edges", () => {
    expect(wouldCreateCycle([{ taskId: "a", dependsOnId: "b" }], "b", "a")).toBe(true);
  });
});

async function user(email: string) {
  const id = randomUUID();
  await prisma.user.create({
    data: { id, name: "کاربر آزمون", email, emailVerified: true },
  });
  return id;
}
