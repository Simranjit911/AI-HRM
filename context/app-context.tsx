"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useTransition,
  useRef,
} from "react";
import { useRouter } from "next/navigation";

export interface AppContextType {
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
  const refreshInFlightRef = useRef<Set<string>>(new Set());

  const refreshPage = useCallback(
    async (pageKey: string, customFetcher?: () => Promise<void>) => {
      if (refreshInFlightRef.current.has(pageKey)) return;
      refreshInFlightRef.current.add(pageKey);
      setPageLoading((prev) => ({ ...prev, [pageKey]: true }));
      setPageErrors((prev) => ({ ...prev, [pageKey]: null }));

      try {
        if (customFetcher) {
          await customFetcher();
        }

        // Trigger Next.js Server Component re-render so server props are fresh
        startTransition(() => {
          router.refresh();
        });
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, customFetcher ? 150 : 500);
        });

        if (pageKey === "notifications") {
          await fetchNotifications();
        } else if (pageKey === "employees") {
          await fetchUsers();
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Failed to refresh page data";
        setPageErrors((prev) => ({ ...prev, [pageKey]: message }));
      } finally {
        refreshInFlightRef.current.delete(pageKey);
        setPageLoading((prev) => ({ ...prev, [pageKey]: false }));
      }
    },
    [router, fetchNotifications, fetchUsers]
  );

  const value = useMemo<AppContextType>(
    () => ({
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
