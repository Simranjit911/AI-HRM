import { Role } from "@prisma/client";

export interface NavItem {
  title: string;
  href: string;
  iconName:
    | "LayoutDashboard"
    | "UserPlus"
    | "Users"
    | "Calendar"
    | "FileText"
    | "Bell"
    | "ShieldCheck"
    | "Clock"
    | "Sparkles";
  badge?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: Record<Role, NavGroup[]> = {
  [Role.SYSTEM_ADMIN]: [
    {
      label: "Overview",
      items: [
        { title: "Dashboard", href: "/dashboard", iconName: "LayoutDashboard" },
        { title: "AI Assistant", href: "/chat", iconName: "Sparkles" },
      ],
    },
    {
      label: "People & Org",
      items: [
        { title: "Employees", href: "/admin/employees", iconName: "Users" },
        { title: "Departments", href: "/admin/departments", iconName: "ShieldCheck" },
        { title: "Invites & Access", href: "/admin/invites", iconName: "UserPlus" },
      ],
    },
    {
      label: "Leave & Attendance",
      items: [
        { title: "Approval Queue", href: "/approvals", iconName: "Calendar" },
        { title: "Team Calendar", href: "/leave/calendar", iconName: "Calendar" },
        { title: "Leave Types", href: "/admin/leave-types", iconName: "Calendar" },
        { title: "Work Schedule", href: "/admin/schedule", iconName: "Clock" },
        { title: "Holidays", href: "/admin/holidays", iconName: "Calendar" },
      ],
    },
    {
      label: "Workspace",
      items: [
        { title: "Documents", href: "/documents", iconName: "FileText" },
        { title: "Notifications", href: "/notifications", iconName: "Bell" },
        { title: "My Profile", href: "/profile", iconName: "Users" },
      ],
    },
  ],
  [Role.MANAGER]: [
    {
      label: "Overview",
      items: [
        { title: "Dashboard", href: "/dashboard", iconName: "LayoutDashboard" },
        { title: "AI Assistant", href: "/chat", iconName: "Sparkles" },
      ],
    },
    {
      label: "Team Management",
      items: [
        { title: "My Team", href: "/my-team", iconName: "Users" },
        { title: "Team Invites", href: "/admin/invites", iconName: "UserPlus" },
        { title: "Approvals", href: "/approvals", iconName: "Calendar" },
        { title: "Team Calendar", href: "/leave/calendar", iconName: "Calendar" },
      ],
    },
    {
      label: "Personal HR",
      items: [
        { title: "My Leave", href: "/leave", iconName: "Calendar" },
        { title: "Attendance", href: "/attendance", iconName: "Clock" },
        { title: "Documents", href: "/documents", iconName: "FileText" },
        { title: "Notifications", href: "/notifications", iconName: "Bell" },
        { title: "My Profile", href: "/profile", iconName: "Users" },
      ],
    },
  ],
  [Role.EMPLOYEE]: [
    {
      label: "Overview",
      items: [
        { title: "Dashboard", href: "/dashboard", iconName: "LayoutDashboard" },
        { title: "AI Assistant", href: "/chat", iconName: "Sparkles" },
      ],
    },
    {
      label: "Self Service",
      items: [
        { title: "My Leave", href: "/leave", iconName: "Calendar" },
        { title: "Attendance", href: "/attendance", iconName: "Clock" },
        { title: "Documents", href: "/documents", iconName: "FileText" },
        { title: "Notifications", href: "/notifications", iconName: "Bell" },
        { title: "My Profile", href: "/profile", iconName: "Users" },
      ],
    },
  ],
};

export const NAV_ITEMS: Record<Role, NavItem[]> = {
  [Role.SYSTEM_ADMIN]: NAV_GROUPS[Role.SYSTEM_ADMIN].flatMap((g) => g.items),
  [Role.MANAGER]: NAV_GROUPS[Role.MANAGER].flatMap((g) => g.items),
  [Role.EMPLOYEE]: NAV_GROUPS[Role.EMPLOYEE].flatMap((g) => g.items),
};

/**
 * Resolves the active nav group + item for the current pathname.
 * Uses longest-prefix matching so sibling routes like /leave and
 * /leave/calendar never both highlight at once.
 */
export function findActiveNav(
  role: Role,
  pathname: string
): { groupLabel: string; item: NavItem } | undefined {
  const groups = NAV_GROUPS[role] || [];
  let bestMatch: { groupLabel: string; item: NavItem } | undefined;

  for (const group of groups) {
    for (const item of group.items) {
      const isMatch = pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (
        isMatch &&
        (!bestMatch || item.href.length > bestMatch.item.href.length)
      ) {
        bestMatch = { groupLabel: group.label, item };
      }
    }
  }

  return bestMatch;
}

export function findActiveNavItem(role: Role, pathname: string): NavItem | undefined {
  return findActiveNav(role, pathname)?.item;
}
