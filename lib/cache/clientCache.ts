/**
 * Client-Side Caching System for Mobile APK and Web.
 *
 * Caches persistent user profiles, avatars, and dashboard state in localStorage
 * and WebView CacheStorage so that:
 * 1. The native app shell (header, sidebar/tab-bar, logo, user avatar) renders INSTANTLY on app launch.
 * 2. Tab transitions show pixel-matched skeleton layouts with cached counts rather than blank screens.
 * 3. External assets (CDN logos, avatars) are stored in the browser/Capacitor cache for instant offline reuse.
 */

import type { User } from "@/types";

const CACHE_USER_KEY = "ifind_cached_user";
const CACHE_DASHBOARD_KEY = "ifind_cached_dashboard_summary";
const CACHE_AVATAR_KEY = "ifind_cached_avatar";
const RUNTIME_CACHE_NAME = "ifind-runtime-cache-v1";

export interface CachedDashboardSummary {
  appliedCount: number;
  savedCount: number;
  recommendedCount: number;
  browseCount: number;
  profileCompletionScore: number;
  updatedAt: number;
}

export function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

/**
 * Saves user details to fast local storage for instant shell hydration on startup.
 */
export function cacheUserData(user: Partial<User>): void {
  if (!isBrowser() || !user) return;
  try {
    const compact: Partial<User> = {
      _id: user._id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role || "user",
      profilePicture: user.profilePicture || null,
      profileCompletionScore: user.profileCompletionScore ?? 20,
      city: user.city,
      country: user.country,
      phone: user.phone,
      linkedinId: user.linkedinId,
      linkedinVerification: user.linkedinVerification,
    };
    localStorage.setItem(CACHE_USER_KEY, JSON.stringify(compact));

    if (user.username) {
      localStorage.setItem(`${CACHE_USER_KEY}_${user.username.toLowerCase()}`, JSON.stringify(compact));
    }

    if (user.profilePicture) {
      localStorage.setItem(CACHE_AVATAR_KEY, user.profilePicture);
      preloadAndCacheAsset(user.profilePicture).catch(() => {});
    }
  } catch (err) {
    console.warn("[clientCache] Failed to cache user data", err);
  }
}

/**
 * Synchronously retrieves cached user data from flash storage.
 */
export function getCachedUserData(username?: string): Partial<User> | null {
  if (!isBrowser()) return null;
  try {
    if (username) {
      const specific = localStorage.getItem(`${CACHE_USER_KEY}_${username.toLowerCase()}`);
      if (specific) return JSON.parse(specific) as Partial<User>;
    }
    const generic = localStorage.getItem(CACHE_USER_KEY);
    if (generic) return JSON.parse(generic) as Partial<User>;
  } catch {
    return null;
  }
  return null;
}

/**
 * Caches summary counts to populate metric cards while fresh data streams from DB.
 */
export function cacheDashboardSummary(summary: {
  appliedCount: number;
  savedCount: number;
  recommendedCount: number;
  browseCount: number;
  profileCompletionScore?: number;
}): void {
  if (!isBrowser()) return;
  try {
    const data: CachedDashboardSummary = {
      ...summary,
      profileCompletionScore: summary.profileCompletionScore ?? 20,
      updatedAt: Date.now(),
    };
    localStorage.setItem(CACHE_DASHBOARD_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn("[clientCache] Failed to cache dashboard summary", err);
  }
}

/**
 * Synchronously retrieves cached dashboard summary counts.
 */
export function getCachedDashboardSummary(): CachedDashboardSummary | null {
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(CACHE_DASHBOARD_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CachedDashboardSummary;
  } catch {
    return null;
  }
}

/**
 * Preloads and caches image assets (company logos, avatars) in CacheStorage
 * for instant retrieval by the WebView without network round-trips.
 */
export async function preloadAndCacheAsset(url: string): Promise<void> {
  if (!isBrowser() || !url || !("caches" in window)) return;
  try {
    if (!url.startsWith("http://") && !url.startsWith("https://")) return;
    const cache = await caches.open(RUNTIME_CACHE_NAME);
    const match = await cache.match(url);
    if (!match) {
      // Fetch in background and store in cache
      const response = await fetch(url, { mode: "cors", credentials: "omit" });
      if (response.ok) {
        await cache.put(url, response.clone());
      }
    }
  } catch {
    // Ignore cross-origin cache errors silently
  }
}

/**
 * Preloads brand logos and user avatar into Image memory for instantaneous display.
 */
export function preloadAppShellAssets(): void {
  if (!isBrowser()) return;
  const logos = ["/logo-mark.svg", "/logo-clean.svg", "/logo-mark-dark.svg", "/logo-clean-dark.svg"];
  for (const src of logos) {
    const img = new Image();
    img.src = src;
  }
  const avatar = localStorage.getItem(CACHE_AVATAR_KEY);
  if (avatar) {
    const img = new Image();
    img.src = avatar;
  }
}

/**
 * Clears all cached user data and dashboard state on logout.
 */
export function clearClientCache(): void {
  if (!isBrowser()) return;
  try {
    localStorage.removeItem(CACHE_USER_KEY);
    localStorage.removeItem(CACHE_DASHBOARD_KEY);
    localStorage.removeItem(CACHE_AVATAR_KEY);
  } catch (err) {
    console.warn("[clientCache] Failed to clear client cache", err);
  }
}
