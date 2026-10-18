import {
  Bell,
  Calendar,
  Clock,
  FileText,
  LayoutDashboard,
  Megaphone,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { NavItem } from "./nav-items";

export const NAV_ICONS: Record<NavItem["iconName"], LucideIcon> = {
  LayoutDashboard,
  UserPlus,
  Users,
  Calendar,
  FileText,
  Bell,
  ShieldCheck,
  Clock,
  Megaphone,
  Sparkles,
};

export function NavIcon({
  name,
  className,
}: {
  name: NavItem["iconName"];
  className?: string;
}) {
  const Icon = NAV_ICONS[name] ?? LayoutDashboard;
  return <Icon className={className} />;
}
