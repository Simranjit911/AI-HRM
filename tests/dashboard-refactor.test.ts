import { describe, it, expect, vi } from "vitest";
import { Role } from "@prisma/client";
import { findActiveNav, findActiveNavItem, NAV_GROUPS } from "@/components/layout/nav-items";
import { buildQueryString } from "@/lib/route-redirect";

describe("Route Architecture & Navigation Hierarchy", () => {
  describe("findActiveNav resolution", () => {
    it("resolves Overview routes correctly", () => {
      const dashboardMatch = findActiveNav(Role.SYSTEM_ADMIN, "/dashboard");
      expect(dashboardMatch).toBeDefined();
      expect(dashboardMatch?.groupLabel).toBe("Overview");
      expect(dashboardMatch?.item.href).toBe("/dashboard");

      const aiMatch = findActiveNav(Role.SYSTEM_ADMIN, "/ai-assistant");
      expect(aiMatch).toBeDefined();
      expect(aiMatch?.groupLabel).toBe("Overview");
      expect(aiMatch?.item.href).toBe("/ai-assistant");
    });

    it("resolves People & Organization routes and sub-items", () => {
      // Direct directory
      const empMatch = findActiveNav(Role.SYSTEM_ADMIN, "/employees");
      expect(empMatch).toBeDefined();
      expect(empMatch?.groupLabel).toBe("People & Organization");
      expect(empMatch?.item.href).toBe("/employees");

      // Invite sub-page
      const inviteMatch = findActiveNav(Role.SYSTEM_ADMIN, "/employees/invite");
      expect(inviteMatch).toBeDefined();
      expect(inviteMatch?.groupLabel).toBe("People & Organization");
      expect(inviteMatch?.item.href).toBe("/employees");
      expect(inviteMatch?.subItem?.href).toBe("/employees/invite");
      expect(inviteMatch?.subItem?.title).toBe("Invite Employee");

      // Dynamic employee details route
      const detailsMatch = findActiveNav(Role.SYSTEM_ADMIN, "/employees/cm12345");
      expect(detailsMatch).toBeDefined();
      expect(detailsMatch?.item.href).toBe("/employees");

      // Departments
      const deptMatch = findActiveNav(Role.SYSTEM_ADMIN, "/departments");
      expect(deptMatch).toBeDefined();
      expect(deptMatch?.groupLabel).toBe("People & Organization");
      expect(deptMatch?.item.href).toBe("/departments");
    });

    it("resolves Leave & Attendance routes and sub-items", () => {
      const leavesMatch = findActiveNav(Role.SYSTEM_ADMIN, "/leaves");
      expect(leavesMatch).toBeDefined();
      expect(leavesMatch?.groupLabel).toBe("Leave & Attendance");
      expect(leavesMatch?.item.href).toBe("/leaves");

      const approvalsMatch = findActiveNav(Role.SYSTEM_ADMIN, "/leaves/approvals");
      expect(approvalsMatch).toBeDefined();
      expect(approvalsMatch?.groupLabel).toBe("Leave & Attendance");
      expect(approvalsMatch?.item.href).toBe("/leaves");
      expect(approvalsMatch?.subItem?.href).toBe("/leaves/approvals");

      const calendarMatch = findActiveNav(Role.SYSTEM_ADMIN, "/leaves/calendar");
      expect(calendarMatch).toBeDefined();
      expect(calendarMatch?.subItem?.href).toBe("/leaves/calendar");

      // Standalone Leave Types page is retired (redirects to /leaves)
      const typesMatch = findActiveNav(Role.SYSTEM_ADMIN, "/leaves/types");
      expect(typesMatch?.subItem?.href).toBe("/leaves");
      expect(typesMatch?.item.href).toBe("/leaves");

      const schedulesMatch = findActiveNav(Role.SYSTEM_ADMIN, "/leaves/schedules");
      expect(schedulesMatch?.subItem?.href).toBe("/leaves/schedules");

      const holidaysMatch = findActiveNav(Role.SYSTEM_ADMIN, "/leaves/holidays");
      expect(holidaysMatch?.subItem?.href).toBe("/leaves/holidays");

      const announcementMatch = findActiveNav(Role.SYSTEM_ADMIN, "/announcement");
      expect(announcementMatch?.groupLabel).toBe("Workspace");
      expect(announcementMatch?.item.href).toBe("/announcement");

      const attendanceMatch = findActiveNav(Role.SYSTEM_ADMIN, "/attendance");
      expect(attendanceMatch?.groupLabel).toBe("Leave & Attendance");
      expect(attendanceMatch?.item.href).toBe("/attendance");
    });

    it("ensures Manager has scoped team and approval routes", () => {
      const managerNav = NAV_GROUPS[Role.MANAGER];
      const allHrefs = managerNav.flatMap((g) => g.items.flatMap((i) => [i.href, ...(i.items?.map((s) => s.href) || [])]));

      expect(allHrefs).toContain("/my-team");
      expect(allHrefs).toContain("/employees/invite");
      expect(allHrefs).toContain("/leaves/approvals");
      expect(allHrefs).toContain("/leaves/calendar");
      expect(allHrefs).toContain("/announcement");
      expect(allHrefs).toContain("/attendance");
      // Manager should not have admin-only schedule or holiday config
      expect(allHrefs).not.toContain("/leaves/schedules");
      expect(allHrefs).not.toContain("/leaves/holidays");
      expect(allHrefs).not.toContain("/leaves/types");
      expect(allHrefs).not.toContain("/departments");
    });

    it("ensures Employee has self-service routes only", () => {
      const empNav = NAV_GROUPS[Role.EMPLOYEE];
      const allHrefs = empNav.flatMap((g) => g.items.flatMap((i) => [i.href, ...(i.items?.map((s) => s.href) || [])]));

      expect(allHrefs).toContain("/dashboard");
      expect(allHrefs).toContain("/ai-assistant");
      expect(allHrefs).toContain("/leaves");
      expect(allHrefs).toContain("/attendance");
      expect(allHrefs).toContain("/documents");
      expect(allHrefs).toContain("/announcement");
      expect(allHrefs).not.toContain("/leaves/approvals");
      expect(allHrefs).not.toContain("/employees");
    });
  });

  describe("buildQueryString helper", () => {
    it("returns empty string for undefined or empty params", () => {
      expect(buildQueryString(undefined)).toBe("");
      expect(buildQueryString({})).toBe("");
    });

    it("constructs proper query strings for single parameters", () => {
      expect(buildQueryString({ search: "john" })).toBe("?search=john");
      expect(buildQueryString({ month: "10", year: "2026" })).toBe("?month=10&year=2026");
    });

    it("preserves array parameters correctly", () => {
      const qs = buildQueryString({ filter: ["a", "b"] });
      expect(qs).toBe("?filter=a&filter=b");
    });
  });
});
