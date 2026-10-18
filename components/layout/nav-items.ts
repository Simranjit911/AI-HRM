import { Role } from "@prisma/client";

export interface NavSubItem {
  title: string;
  href: string;
  badge?: string;
}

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
    | "Megaphone"
    | "Sparkles";
  badge?: string;
  items?: NavSubItem[];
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
        { title: "AI Assistant", href: "/ai-assistant", iconName: "Sparkles" },
      ],
    },
    {
      label: "People & Organization",
      items: [
        {
          title: "Employees",
          href: "/employees",
          iconName: "Users",
          items: [
            { title: "Employee Directory", href: "/employees" },
            { title: "Invite Employee", href: "/employees/invite" },
          ],
        },
        { title: "Departments", href: "/departments", iconName: "ShieldCheck" },
      ],
    },
    {
      label: "Leave & Attendance",
      items: [
        {
          title: "Leave Management",
          href: "/leaves",
          iconName: "Calendar",
          items: [
            { title: "Overview", href: "/leaves" },
            { title: "Approval Queue", href: "/leaves/approvals" },
            { title: "Team Calendar", href: "/leaves/calendar" },
            { title: "Work Schedules", href: "/leaves/schedules" },
            { title: "Holidays", href: "/leaves/holidays" },
          ],
        },
        { title: "Attendance", href: "/attendance", iconName: "Clock" },
      ],
    },
    {
      label: "Workspace",
      items: [
        { title: "Documents", href: "/documents", iconName: "FileText" },
        { title: "Announcements", href: "/announcement", iconName: "Megaphone" },
        { title: "Notifications", href: "/notifications", iconName: "Bell" },
      ],
    },
    {
      label: "Account",
      items: [
        { title: "My Profile", href: "/profile", iconName: "Users" },
      ],
    },
  ],
  [Role.MANAGER]: [
    {
      label: "Overview",
      items: [
        { title: "Dashboard", href: "/dashboard", iconName: "LayoutDashboard" },
        { title: "AI Assistant", href: "/ai-assistant", iconName: "Sparkles" },
      ],
    },
    {
      label: "People & Organization",
      items: [
        {
          title: "Team Management",
          href: "/my-team",
          iconName: "Users",
          items: [
            { title: "My Team", href: "/my-team" },
            { title: "Invite Employee", href: "/employees/invite" },
          ],
        },
      ],
    },
    {
      label: "Leave & Attendance",
      items: [
        {
          title: "Leave Management",
          href: "/leaves",
          iconName: "Calendar",
          items: [
            { title: "My Leave", href: "/leaves" },
            { title: "Approval Queue", href: "/leaves/approvals" },
            { title: "Team Calendar", href: "/leaves/calendar" },
          ],
        },
        { title: "Attendance", href: "/attendance", iconName: "Clock" },
      ],
    },
    {
      label: "Workspace",
      items: [
        { title: "Documents", href: "/documents", iconName: "FileText" },
        { title: "Announcements", href: "/announcement", iconName: "Megaphone" },
        { title: "Notifications", href: "/notifications", iconName: "Bell" },
      ],
    },
    {
      label: "Account",
      items: [
        { title: "My Profile", href: "/profile", iconName: "Users" },
      ],
    },
  ],
  [Role.EMPLOYEE]: [
    {
      label: "Overview",
      items: [
        { title: "Dashboard", href: "/dashboard", iconName: "LayoutDashboard" },
        { title: "AI Assistant", href: "/ai-assistant", iconName: "Sparkles" },
      ],
    },
    {
      label: "Leave & Attendance",
      items: [
        { title: "My Leave", href: "/leaves", iconName: "Calendar" },
        { title: "Attendance", href: "/attendance", iconName: "Clock" },
      ],
    },
    {
      label: "Workspace",
      items: [
        { title: "Documents", href: "/documents", iconName: "FileText" },
        { title: "Announcements", href: "/announcement", iconName: "Megaphone" },
        { title: "Notifications", href: "/notifications", iconName: "Bell" },
      ],
    },
    {
      label: "Account",
      items: [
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

export interface ActiveNavMatch {
  groupLabel: string;
  item: NavItem;
  subItem?: NavSubItem;
}

/**
 * Resolves the active nav group + item (+ optional sub-item) for the current pathname.
 * Uses weighted longest-match scoring so nested and sibling routes highlight accurately.
 */
export function findActiveNav(
  role: Role,
  pathname: string
): ActiveNavMatch | undefined {
  const groups = NAV_GROUPS[role] || [];
  let bestMatch: ActiveNavMatch | undefined;
  let bestScore = -1;

  for (const group of groups) {
    for (const item of group.items) {
      if (item.items && item.items.length > 0) {
        for (const subItem of item.items) {
          const isExact = pathname === subItem.href;
          const isPrefix = pathname.startsWith(`${subItem.href}/`);
          if (isExact || isPrefix) {
            const score = subItem.href.length + (isExact ? 1000 : 0);
            if (score > bestScore) {
              bestScore = score;
              bestMatch = { groupLabel: group.label, item, subItem };
            }
          }
        }
      }

      const isExact = pathname === item.href;
      const isPrefix = pathname.startsWith(`${item.href}/`);
      if (isExact || isPrefix) {
        const score = item.href.length + (isExact ? 1000 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestMatch = { groupLabel: group.label, item };
        }
      }
    }
  }

  return bestMatch;
}

export function findActiveNavItem(role: Role, pathname: string): NavItem | undefined {
  return findActiveNav(role, pathname)?.item;
}
