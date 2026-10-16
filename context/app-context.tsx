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

        // Trigger Next.js Server Component re-render so server props are fresh
        await new Promise<void>((resolve) => {
          startTransition(() => {
            router.refresh();
            resolve();
          });
        });

        if (pageKey === "dashboard" && adminAttendance !== null) {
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
    [router, adminAttendance, fetchAdminAttendance, fetchNotifications, fetchUsers]
  );

  const value = useMemo<AppContextType>(
    () => ({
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
