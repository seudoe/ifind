"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Internship, User } from "@/types";
import { RECOMMENDATIONS_UPDATED } from "@/lib/recommendationProgress";
import { isNativeApp } from "@/lib/apiOrigin";
import { clearMobileSession } from "@/lib/mobileAuth";
import { cacheUserData, getCachedUserData, cacheDashboardSummary, preloadAppShellAssets } from "@/lib/cache/clientCache";

export interface StudentDashboardData {
  user: User;
  browse: Internship[];
  saved: Internship[];
  recommended: Internship[];
  applied: Internship[];
}

export interface StudentState {
  data: StudentDashboardData | null;
  cachedUser: Partial<User> | null;
  error: string | null;
  loading: boolean;
  mutate: () => Promise<void>;
}

const StudentContext = createContext<StudentState | null>(null);

/** Fetches the dashboard once for the whole student area; tab changes reuse it. */
export function StudentProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [cachedUser, setCachedUser] = useState<Partial<User> | null>(() => getCachedUserData());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const mutate = useCallback(async () => {
    try {
      const response = await fetch("/api/user/dashboard", { credentials: "include" });
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 401 && isNativeApp()) {
          clearMobileSession();
          window.location.href = "/phone";
          return;
        }
        throw new Error(body.error || "Unable to load student data");
      }
      setData(body.data);
      if (body.data?.user) {
        cacheUserData(body.data.user);
        setCachedUser(body.data.user);
        cacheDashboardSummary({
          appliedCount: body.data.applied?.length || 0,
          savedCount: body.data.saved?.length || 0,
          recommendedCount: body.data.recommended?.length || 0,
          browseCount: body.data.browse?.length || 0,
          profileCompletionScore: body.data.user?.profileCompletionScore,
        });
      }
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load student data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    preloadAppShellAssets();
    mutate();
  }, [mutate]);

  // The progress card announces a finished recommendation run: reload the dashboard so the new list shows up
  useEffect(() => {
    window.addEventListener(RECOMMENDATIONS_UPDATED, mutate);
    return () => window.removeEventListener(RECOMMENDATIONS_UPDATED, mutate);
  }, [mutate]);

  const value = useMemo(
    () => ({ data, cachedUser, error, loading, mutate }),
    [data, cachedUser, error, loading, mutate]
  );
  return <StudentContext.Provider value={value}>{children}</StudentContext.Provider>;
}

export function useStudent(): StudentState {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error("useStudent must be used inside StudentProvider");
  return ctx;
}

/** Like useStudent, but null outside the student area (components shared with other layouts). */
export function useOptionalStudent(): StudentState | null {
  return useContext(StudentContext);
}
