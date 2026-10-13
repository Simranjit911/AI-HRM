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
      ],
    },
    {
      label: "People & Security",
      items: [
        { title: "Invites & Access", href: "/admin/invites", iconName: "UserPlus" },
      ],
    },
  ],
  [Role.MANAGER]: [
    {
      label: "Overview",
      items: [
        { title: "Dashboard", href: "/dashboard", iconName: "LayoutDashboard" },
      ],
    },
    {
      label: "Team Management",
      items: [
        { title: "Team Invites", href: "/admin/invites", iconName: "UserPlus" },
      ],
    },
  ],
  [Role.EMPLOYEE]: [
    {
      label: "Overview",
      items: [
        { title: "Dashboard", href: "/dashboard", iconName: "LayoutDashboard" },
      ],
    },
  ],
};

export const NAV_ITEMS: Record<Role, NavItem[]> = {
  [Role.SYSTEM_ADMIN]: NAV_GROUPS[Role.SYSTEM_ADMIN].flatMap((g) => g.items),
  [Role.MANAGER]: NAV_GROUPS[Role.MANAGER].flatMap((g) => g.items),
  [Role.EMPLOYEE]: NAV_GROUPS[Role.EMPLOYEE].flatMap((g) => g.items),
};
