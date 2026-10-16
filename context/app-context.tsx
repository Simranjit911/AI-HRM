"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";

export interface DashboardData {
  stats: any | null;
  widgets: any | null;
  attendance: any | null;
  activity: any | null;
}

export interface AdminAttendanceData {
  date: string;
  records: Array<{
    id: string;
    employeeId: string;
    userId: string;
    name: string;
    email: string;
    employeeCode: string;
    department: string;
    designation: string;
    checkInAt: string | null;
    checkOutAt: string | null;
    workedMinutes: number;
    workedHours: string;
    isLate: boolean;
    isEarlyDeparture: boolean;
    missingCheckout: boolean;
    leaveType: string | null;
    status: "PRESENT" | "LATE" | "CHECKED_OUT" | "MISSING_CHECKOUT" | "ON_LEAVE" | "NOT_CHECKED_IN";
  }>;
  stats: {
    totalEmployees: number;
    presentTotal: number;
    onTimeCount: number;
    lateCount: number;
    checkedOutCount: number;
    onLeaveCount: number;
    notCheckedInCount: number;
    attendanceRate: number;
    onTimeRate: number;
  };
  chartData: Array<{
    name: string;
    count: number;
    percentage: number;
    color: string;
  }>;
}

export interface AppContextType {
  // Dashboard slice
  dashboardData: DashboardData;
  dashboardLoading: Record<keyof DashboardData, boolean>;
  dashboardErrors: Record<keyof DashboardData, string | null>;
  fetchStats: () => Promise<void>;
  fetchAttendance: () => Promise<void>;
  fetchWidgets: () => Promise<void>;
  fetchActivity: () => Promise<void>;
  refreshDashboard: () => Promise<void>;

  // Super Admin Attendance Slice
  adminAttendance: AdminAttendanceData | null;
  adminAttendanceLoading: boolean;
  adminAttendanceError: string | null;
  fetchAdminAttendance: () => Promise<void>;

  // Notifications slice
  notifications: { items: any[]; unreadCount: number } | null;
  notificationsLoading: boolean;
  notificationsError: string | null;
  fetchNotifications: () => Promise<void>;
  setUnreadCountOptimistic: (count: number) => void;

  // Users slice
  users: any[] | null;
  usersLoading: boolean;
  usersError: string | null;
  fetchUsers: () => Promise<void>;

  // Page-level Refresh & Loading Coordination
  pageLoading: Record<string, boolean>;
  pageErrors: Record<string, string | null>;
  refreshPage: (pageKey: string, customFetcher?: () => Promise<void>) => Promise<void>;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  // ==================== DASHBOARD STATE ====================
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    stats: null,
    widgets: null,
    attendance: null,
    activity: null,
  });

  const [dashboardLoading, setDashboardLoading] = useState<Record<keyof DashboardData, boolean>>({
    stats: false,
    widgets: false,
    attendance: false,
    activity: false,
  });

  const [dashboardErrors, setDashboardErrors] = useState<Record<keyof DashboardData, string | null>>({
    stats: null,
    widgets: null,
    attendance: null,
    activity: null,
  });

  // Reusable fetcher for dashboard sections
  const fetchDashboardSection = useCallback(async (section: keyof DashboardData, url: string) => {
    setDashboardLoading((prev) => ({ ...prev, [section]: true }));
    setDashboardErrors((prev) => ({ ...prev, [section]: null }));
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = await res.json();
      setDashboardData((prev) => ({ ...prev, [section]: data }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load section";
      setDashboardErrors((prev) => ({ ...prev, [section]: message }));
    } finally {
      setDashboardLoading((prev) => ({ ...prev, [section]: false }));
    }
  }, []);

  const fetchStats = useCallback(
    () => fetchDashboardSection("stats", "/api/dashboard/stats"),
    [fetchDashboardSection]
  );

  const fetchAttendance = useCallback(
    () => fetchDashboardSection("attendance", "/api/dashboard/attendance"),
    [fetchDashboardSection]
  );

  const fetchWidgets = useCallback(
    () => fetchDashboardSection("widgets", "/api/dashboard/widgets"),
    [fetchDashboardSection]
  );

  const fetchActivity = useCallback(
    () => fetchDashboardSection("activity", "/api/dashboard/stats"),
    [fetchDashboardSection]
  );

  const refreshDashboard = useCallback(async () => {
    await Promise.allSettled([
      fetchStats(),
      fetchAttendance(),
      fetchWidgets(),
      fetchActivity(),
    ]);
  }, [fetchStats, fetchAttendance, fetchWidgets, fetchActivity]);

  // ==================== SUPER ADMIN ATTENDANCE ====================
  const [adminAttendance, setAdminAttendance] = useState<AdminAttendanceData | null>(null);
  const [adminAttendanceLoading, setAdminAttendanceLoading] = useState(false);
  const [adminAttendanceError, setAdminAttendanceError] = useState<string | null>(null);

  const fetchAdminAttendance = useCallback(async () => {
    setAdminAttendanceLoading(true);
    setAdminAttendanceError(null);
    try {
      const res = await fetch("/api/dashboard/attendance/admin");
      if (!res.ok) throw new Error(`Failed to load attendance records (${res.status})`);
      const data = await res.json();
      setAdminAttendance(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load admin attendance";
      setAdminAttendanceError(message);
    } finally {
      setAdminAttendanceLoading(false);
    }
  }, []);

  // ==================== NOTIFICATIONS STATE ====================
  const [notifications, setNotifications] = useState<{ items: any[]; unreadCount: number } | null>(null);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    setNotificationsLoading(true);
    setNotificationsError(null);
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = await res.json();
      setNotifications(data);
    } catch (err: unknown) {
      setNotificationsError(err instanceof Error ? err.message : "Failed to load notifications");
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  const setUnreadCountOptimistic = useCallback((count: number) => {
    setNotifications((prev) => (prev ? { ...prev, unreadCount: Math.max(0, count) } : null));
  }, []);

  // ==================== USERS STATE ====================
  const [users, setUsers] = useState<any[] | null>(null);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      const res = await fetch("/api/users");
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = await res.json();
      setUsers(data.users || []);
    } catch (err: unknown) {
      setUsersError(err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setUsersLoading(false);
    }
  }, []);

  // ==================== PAGE-LEVEL REFRESH COORDINATOR ====================
  const [pageLoading, setPageLoading] = useState<Record<string, boolean>>({});
  const [pageErrors, setPageErrors] = useState<Record<string, string | null>>({});

  const refreshPage = useCallback(
    async (pageKey: string, customFetcher?: () => Promise<void>) => {
      setPageLoading((prev) => ({ ...prev, [pageKey]: true }));
      setPageErrors((prev) => ({ ...prev, [pageKey]: null }));

      try {
        if (customFetcher) {
          await customFetcher();
        }

        // Trigger Next.js Server Component revalidation
        await new Promise<void>((resolve) => {
          startTransition(() => {
            router.refresh();
            resolve();
          });
        });

        // If dashboard or attendance, also re-fetch context
        if (pageKey === "dashboard") {
          await refreshDashboard();
          await fetchAdminAttendance().catch(() => {});
        } else if (pageKey === "notifications") {
          await fetchNotifications();
        } else if (pageKey === "employees") {
          await fetchUsers();
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Failed to refresh page data";
        setPageErrors((prev) => ({ ...prev, [pageKey]: message }));
      } finally {
        setPageLoading((prev) => ({ ...prev, [pageKey]: false }));
      }
    },
    [router, refreshDashboard, fetchAdminAttendance, fetchNotifications, fetchUsers]
  );

  const value = useMemo<AppContextType>(
    () => ({
      dashboardData,
      dashboardLoading,
      dashboardErrors,
      fetchStats,
      fetchAttendance,
      fetchWidgets,
      fetchActivity,
      refreshDashboard,
      adminAttendance,
      adminAttendanceLoading,
      adminAttendanceError,
      fetchAdminAttendance,
      notifications,
      notificationsLoading,
      notificationsError,
      fetchNotifications,
      setUnreadCountOptimistic,
      users,
      usersLoading,
      usersError,
      fetchUsers,
      pageLoading,
      pageErrors,
      refreshPage,
    }),
    [
      dashboardData,
      dashboardLoading,
      dashboardErrors,
      fetchStats,
      fetchAttendance,
      fetchWidgets,
      fetchActivity,
      refreshDashboard,
      adminAttendance,
      adminAttendanceLoading,
      adminAttendanceError,
      fetchAdminAttendance,
      notifications,
      notificationsLoading,
      notificationsError,
      fetchNotifications,
      setUnreadCountOptimistic,
      users,
      usersLoading,
      usersError,
      fetchUsers,
      pageLoading,
      pageErrors,
      refreshPage,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return ctx;
}
