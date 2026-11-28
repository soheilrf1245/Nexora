export const PERMISSIONS = {
  WORKSPACE_READ: "workspace.read",
  WORKSPACE_UPDATE: "workspace.update",
  WORKSPACE_DELETE: "workspace.delete",
  MEMBERS_READ: "members.read",
  MEMBERS_INVITE: "members.invite",
  MEMBERS_REMOVE: "members.remove",
  MEMBERS_UPDATE_ROLE: "members.update_role",
  PROJECTS_CREATE: "projects.create",
  PROJECTS_READ: "projects.read",
  PROJECTS_UPDATE: "projects.update",
  PROJECTS_DELETE: "projects.delete",
  TASKS_CREATE: "tasks.create",
  TASKS_READ: "tasks.read",
  TASKS_UPDATE: "tasks.update",
  TASKS_DELETE: "tasks.delete",
  BILLING_READ: "billing.read",
  BILLING_MANAGE: "billing.manage",
  SETTINGS_MANAGE: "settings.manage",
  AUDIT_READ: "audit.read",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS = Object.values(PERMISSIONS);

export const PERMISSION_LABELS: Record<Permission, string> = {
  "workspace.read": "مشاهده فضای کاری",
  "workspace.update": "ویرایش فضای کاری",
  "workspace.delete": "حذف فضای کاری",
  "members.read": "مشاهده اعضا",
  "members.invite": "دعوت عضو",
  "members.remove": "حذف عضو",
  "members.update_role": "تغییر نقش عضو",
  "projects.create": "ایجاد پروژه",
  "projects.read": "مشاهده پروژه‌ها",
  "projects.update": "ویرایش پروژه",
  "projects.delete": "حذف پروژه",
  "tasks.create": "ایجاد کار",
  "tasks.read": "مشاهده کارها",
  "tasks.update": "ویرایش کار",
  "tasks.delete": "حذف کار",
  "billing.read": "مشاهده اشتراک",
  "billing.manage": "مدیریت اشتراک",
  "settings.manage": "مدیریت تنظیمات",
  "audit.read": "مشاهده گزارش امنیتی",
};

export const SYSTEM_ROLES = ["OWNER", "ADMIN", "MANAGER", "MEMBER", "VIEWER"] as const;
export type SystemRoleKey = (typeof SYSTEM_ROLES)[number];

export const ROLE_LABELS: Record<SystemRoleKey, string> = {
  OWNER: "مالک",
  ADMIN: "مدیر",
  MANAGER: "سرپرست",
  MEMBER: "عضو",
  VIEWER: "بیننده",
};

const readWorkspace = [
  PERMISSIONS.WORKSPACE_READ,
  PERMISSIONS.MEMBERS_READ,
  PERMISSIONS.PROJECTS_READ,
  PERMISSIONS.TASKS_READ,
] as const;

export const ROLE_PERMISSIONS: Record<SystemRoleKey, readonly Permission[]> = {
  OWNER: ALL_PERMISSIONS,
  ADMIN: ALL_PERMISSIONS.filter((permission) => permission !== PERMISSIONS.WORKSPACE_DELETE),
  MANAGER: [
    ...readWorkspace,
    PERMISSIONS.MEMBERS_INVITE,
    PERMISSIONS.PROJECTS_CREATE,
    PERMISSIONS.PROJECTS_UPDATE,
    PERMISSIONS.PROJECTS_DELETE,
    PERMISSIONS.TASKS_CREATE,
    PERMISSIONS.TASKS_UPDATE,
    PERMISSIONS.TASKS_DELETE,
    PERMISSIONS.BILLING_READ,
  ],
  MEMBER: [
    ...readWorkspace,
    PERMISSIONS.PROJECTS_CREATE,
    PERMISSIONS.PROJECTS_UPDATE,
    PERMISSIONS.TASKS_CREATE,
    PERMISSIONS.TASKS_UPDATE,
  ],
  VIEWER: [...readWorkspace],
};

export function hasPermission(permissions: Iterable<string>, required: Permission) {
  for (const permission of permissions) {
    if (permission === required) return true;
  }
  return false;
}

export function isSystemRole(key: string): key is SystemRoleKey {
  return (SYSTEM_ROLES as readonly string[]).includes(key);
}
