import { describe, expect, it } from "vitest";

import { ROLE_PERMISSIONS, hasPermission } from "../../src/config/permissions";
import { isWithinLimit } from "../../src/config/plans";
import { formatJalali, jalaliWeekdayIndex } from "../../src/lib/jalali";
import { hashToken, isSlug, slugify } from "../../src/lib/utils";
import { wouldCreateCycle } from "../../src/modules/tasks/cycle";

describe("permissions", () => {
  it("gives the owner every permission and keeps deletion with the owner", () => {
    expect(hasPermission(ROLE_PERMISSIONS.OWNER, "workspace.delete")).toBe(true);
    expect(hasPermission(ROLE_PERMISSIONS.ADMIN, "workspace.delete")).toBe(false);
    expect(hasPermission(ROLE_PERMISSIONS.ADMIN, "billing.manage")).toBe(true);
    expect(hasPermission(ROLE_PERMISSIONS.MEMBER, "tasks.delete")).toBe(false);
    expect(hasPermission(ROLE_PERMISSIONS.VIEWER, "tasks.read")).toBe(true);
    expect(hasPermission(ROLE_PERMISSIONS.VIEWER, "tasks.update")).toBe(false);
  });
});

describe("plan limits", () => {
  it("treats a null limit as unlimited and blocks the boundary", () => {
    expect(isWithinLimit(null, 10_000)).toBe(true);
    expect(isWithinLimit(5, 4)).toBe(true);
    expect(isWithinLimit(5, 5)).toBe(false);
    expect(isWithinLimit(BigInt(100), BigInt(99))).toBe(true);
  });
});

describe("invitation tokens", () => {
  it("stores a hash that is not the raw token", () => {
    const raw = "invite-token-value";
    const hash = hashToken(raw);
    expect(hash).not.toBe(raw);
    expect(hash).toHaveLength(64);
    expect(hashToken(raw)).toBe(hash);
  });
});

describe("slugs", () => {
  it("normalizes latin names and rejects unsafe slugs", () => {
    expect(slugify("Nexora Studio!")).toBe("nexora-studio");
    expect(isSlug("team-alpha")).toBe(true);
    expect(isSlug("Team")).toBe(false);
    expect(isSlug("../etc")).toBe(false);
  });
});

describe("dependencies", () => {
  it("rejects a direct or indirect cycle", () => {
    const edges = [
      { taskId: "b", dependsOnId: "c" },
      { taskId: "c", dependsOnId: "a" },
    ];
    expect(wouldCreateCycle(edges, "a", "a")).toBe(true);
    expect(wouldCreateCycle(edges, "a", "b")).toBe(true);
    expect(wouldCreateCycle(edges, "c", "d")).toBe(false);
  });
});

describe("jalali calendar", () => {
  it("formats Nowruz and places Friday at the end of the week", () => {
    const label = formatJalali(new Date("2025-03-21T12:00:00.000Z"));
    expect(label).toContain("فروردین");
    expect(jalaliWeekdayIndex(1404, 1, 1)).toBe(6);
  });
});
