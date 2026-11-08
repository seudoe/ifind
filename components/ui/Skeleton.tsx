"use client";

import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/Avatar";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Send, Bookmark, TrendingUp, CheckCircle, Sparkles } from "lucide-react";
import { getCachedDashboardSummary, getCachedUserData, type CachedDashboardSummary } from "@/lib/cache/clientCache";
import type { User } from "@/types";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("animate-pulse rounded-[var(--radius-sm)] bg-[var(--surface-3)]", className)} />
  );
}

/**
 * Skeleton for an internship listing card.
 */
export function InternshipCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("plasma-card p-4 space-y-3", className)}>
      <div className="flex items-start gap-3">
        <Skeleton className="h-11 w-11 rounded-[var(--radius-sm)] shrink-0" />
        <div className="flex-1 space-y-2 pt-0.5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-14 rounded-full" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
      <div className="flex gap-2 pt-1">
        <Skeleton className="h-8 flex-1 rounded-[var(--radius-sm)]" />
        <Skeleton className="h-8 w-8 rounded-[var(--radius-sm)]" />
      </div>
    </div>
  );
}

/**
 * Skeletal view for the Student Overview tab.
 * Hydrates instantly from client cache if available, showing live counters
 * while waiting for DB recommendations to load.
 */
export function OverviewSkeleton({
  user,
  summary,
}: {
  user?: Partial<User> | null;
  summary?: CachedDashboardSummary | null;
} = {}) {
  const activeUser = user !== undefined ? user : (typeof window !== "undefined" ? getCachedUserData() : null);
  const activeSummary = summary !== undefined ? summary : (typeof window !== "undefined" ? getCachedDashboardSummary() : null);
  const score = activeSummary?.profileCompletionScore ?? activeUser?.profileCompletionScore ?? 20;

  return (
    <div className="space-y-6 max-w-5xl animate-fadeIn">
      {/* 4 Metric Counter Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {activeSummary ? (
          <>
            <div className="plasma-card p-4">
              <div className="inline-flex p-2 rounded-[var(--radius-sm)] bg-blue-50 text-[var(--primary)] mb-3">
                <Send className="h-4 w-4" />
              </div>
              <p className="text-xl font-bold text-[var(--text)]">{activeSummary.appliedCount}</p>
              <p className="text-xs text-[var(--text-3)] mt-0.5">Applied</p>
            </div>
            <div className="plasma-card p-4">
              <div className="inline-flex p-2 rounded-[var(--radius-sm)] bg-purple-50 text-purple-600 mb-3">
                <Bookmark className="h-4 w-4" />
              </div>
              <p className="text-xl font-bold text-[var(--text)]">{activeSummary.savedCount}</p>
              <p className="text-xs text-[var(--text-3)] mt-0.5">Saved</p>
            </div>
            <div className="plasma-card p-4">
              <div className="inline-flex p-2 rounded-[var(--radius-sm)] bg-green-50 text-green-600 mb-3">
                <TrendingUp className="h-4 w-4" />
              </div>
              <p className="text-xl font-bold text-[var(--text)]">{activeSummary.recommendedCount}</p>
              <p className="text-xs text-[var(--text-3)] mt-0.5">Shortlisted</p>
            </div>
            <div className="plasma-card p-4">
              <div className="inline-flex p-2 rounded-[var(--radius-sm)] bg-amber-50 text-amber-600 mb-3">
                <CheckCircle className="h-4 w-4" />
              </div>
              <p className="text-xl font-bold text-[var(--text)]">{score}%</p>
              <p className="text-xs text-[var(--text-3)] mt-0.5">Profile</p>
            </div>
          </>
        ) : (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="plasma-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="h-7 w-7 rounded-full" />
              </div>
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-2.5 w-16" />
            </div>
          ))
        )}
      </div>

      {/* Talent Profile Card / Completion Banner */}
      <div className="plasma-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {activeUser ? (
              <Avatar src={activeUser.profilePicture} name={activeUser.name || "Student"} size="lg" />
            ) : (
              <Skeleton className="h-14 w-14 rounded-full shrink-0" />
            )}
            <div className="space-y-1">
              {activeUser?.name ? (
                <p className="text-base font-bold text-[var(--text)]">{activeUser.name}</p>
              ) : (
                <Skeleton className="h-5 w-44" />
              )}
              <p className="text-xs text-[var(--text-3)]">
                {activeUser?.city || activeUser?.country ? [activeUser.city, activeUser.country].filter(Boolean).join(", ") : "Talent card visibility active"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-28 rounded-[var(--radius-sm)]" />
            <Skeleton className="h-9 w-24 rounded-[var(--radius-sm)]" />
          </div>
        </div>
        <div className="space-y-1.5 pt-2">
          <div className="flex justify-between items-center">
            <span className="text-xs text-[var(--text-2)] font-medium">Profile Completion</span>
            <span className="text-xs font-bold text-[var(--primary)]">{score}%</span>
          </div>
          <ProgressBar value={score} className="h-2" />
        </div>
      </div>

      {/* Recommended Internships Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 px-0.5">
            <Sparkles className="h-4 w-4 text-[var(--primary)]" />
            <h2 className="text-sm font-semibold text-[var(--heading)]">Best Internships For You</h2>
          </div>
          <Skeleton className="h-7 w-20 rounded-full" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <InternshipCardSkeleton key={i} />
          ))}
        </div>
      </div>

      {/* Recent Applications Section */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--heading)]">Recent Applications</h2>
        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="plasma-card p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-[var(--radius-sm)]" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-28" />
                </div>
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Skeletal view for Browse Internships tab.
 */
export function BrowseSkeleton() {
  return (
    <div className="space-y-5 max-w-6xl animate-fadeIn">
      {/* Search and Filters Bar */}
      <div className="plasma-card p-3 sm:p-4 space-y-3">
        <div className="flex gap-2">
          <Skeleton className="h-10 flex-1 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-10 w-24 rounded-[var(--radius-sm)]" />
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-7 w-20 rounded-full" />
          ))}
        </div>
      </div>

      {/* Grid of Internship Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <InternshipCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

/**
 * Skeletal view for Student Profile tab.
 */
export function ProfileSkeleton({ user }: { user?: { name?: string; username?: string; profilePicture?: string | null } | null }) {
  return (
    <div className="space-y-5 max-w-4xl animate-fadeIn">
      {/* Profile Header Banner */}
      <div className="plasma-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Skeleton className="h-18 w-18 sm:h-20 sm:w-20 rounded-full shrink-0" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-36" />
              <div className="flex flex-wrap gap-2 pt-1">
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-5 w-28 rounded-full" />
              </div>
            </div>
          </div>
          <Skeleton className="h-9 w-28 rounded-[var(--radius-sm)] shrink-0" />
        </div>
      </div>

      {/* Quick Navigation Chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-24 rounded-full shrink-0" />
        ))}
      </div>

      {/* Profile Sections */}
      <div className="space-y-4">
        {/* Summary Card */}
        <div className="plasma-card p-5 space-y-2.5">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-5/6" />
          <Skeleton className="h-3.5 w-4/6" />
        </div>

        {/* Key Skills Card */}
        <div className="plasma-card p-5 space-y-3">
          <Skeleton className="h-5 w-28" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-7 w-20 rounded-full" />
            ))}
          </div>
        </div>

        {/* Education History Card */}
        <div className="plasma-card p-5 space-y-3">
          <Skeleton className="h-5 w-28" />
          <div className="flex items-start gap-3">
            <Skeleton className="h-10 w-10 rounded-[var(--radius-sm)] shrink-0" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        </div>

        {/* Experience / Projects Card */}
        <div className="plasma-card p-5 space-y-3">
          <Skeleton className="h-5 w-36" />
          <div className="flex items-start gap-3">
            <Skeleton className="h-10 w-10 rounded-[var(--radius-sm)] shrink-0" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Skeletal view for Resume Tab.
 */
export function ResumeSkeleton() {
  return (
    <div className="space-y-6 max-w-4xl animate-fadeIn">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-6 w-36" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-9 w-24 rounded-[var(--radius-sm)]" />
        </div>
      </div>

      {/* A4 Paper Document Preview Container */}
      <div className="plasma-card p-6 sm:p-10 max-w-2xl mx-auto space-y-5 min-h-[460px] border border-[var(--border)] shadow-md">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border)]">
          <div className="space-y-2">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-3.5 w-60" />
          </div>
          <Skeleton className="h-12 w-12 rounded-full" />
        </div>
        <div className="space-y-3 pt-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-11/12" />
          <Skeleton className="h-3 w-4/5" />
        </div>
        <div className="space-y-3 pt-3">
          <Skeleton className="h-4 w-28" />
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-52" />
            <Skeleton className="h-3 w-36" />
          </div>
        </div>
        <div className="space-y-2 pt-3">
          <Skeleton className="h-4 w-24" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-16 rounded-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Skeletal view for Saved Internships tab.
 */
export function SavedSkeleton() {
  return (
    <div className="space-y-4 max-w-5xl animate-fadeIn">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-5 w-20" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <InternshipCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

/**
 * Skeletal view for Settings tab.
 */
export function SettingsSkeleton() {
  return (
    <div className="space-y-5 max-w-2xl animate-fadeIn">
      <Skeleton className="h-6 w-32" />

      {/* Account Settings Card */}
      <div className="plasma-card p-5 space-y-4">
        <Skeleton className="h-5 w-40" />
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-10 w-full rounded-[var(--radius-sm)]" />
            </div>
          ))}
        </div>
      </div>

      {/* Notifications Preferences Card */}
      <div className="plasma-card p-5 space-y-4">
        <Skeleton className="h-5 w-48" />
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between py-1">
              <div className="space-y-1">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-56" />
              </div>
              <Skeleton className="h-6 w-11 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Skeletal view for AI Resume Chat tab.
 */
export function ChatSkeleton() {
  return (
    <div className="flex flex-col h-[calc(100dvh-7rem)] max-w-4xl mx-auto space-y-4 animate-fadeIn">
      {/* Header */}
      <div className="plasma-card p-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>

      {/* Chat Messages Body */}
      <div className="flex-1 overflow-y-auto space-y-4 p-2">
        {/* Assistant greeting */}
        <div className="flex items-start gap-3">
          <Skeleton className="h-8 w-8 rounded-full shrink-0 mt-1" />
          <div className="plasma-card p-4 rounded-2xl max-w-md space-y-2">
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-3.5 w-64" />
            <Skeleton className="h-3.5 w-48" />
          </div>
        </div>

        {/* User query */}
        <div className="flex justify-end">
          <div className="p-3.5 rounded-2xl bg-[var(--primary)]/20 max-w-xs space-y-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>

        {/* Assistant analysis response */}
        <div className="flex items-start gap-3">
          <Skeleton className="h-8 w-8 rounded-full shrink-0 mt-1" />
          <div className="plasma-card p-4 rounded-2xl max-w-lg space-y-2.5">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-11/12" />
            <Skeleton className="h-3.5 w-3/4" />
          </div>
        </div>
      </div>

      {/* Input bar */}
      <div className="plasma-card p-2 flex items-center gap-2 rounded-full">
        <Skeleton className="h-10 flex-1 rounded-full ml-2" />
        <Skeleton className="h-10 w-10 rounded-full shrink-0" />
      </div>
    </div>
  );
}

/**
 * Skeletal view for Career Assistant tab.
 */
export function CareerAssistantSkeleton() {
  return (
    <div className="space-y-5 max-w-4xl animate-fadeIn">
      {/* Tool Selector Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-28 rounded-full shrink-0" />
        ))}
      </div>

      {/* Assistant Card */}
      <div className="plasma-card p-5 sm:p-6 space-y-4">
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3.5 w-72" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-10 w-full rounded-[var(--radius-sm)]" />
          <Skeleton className="h-28 w-full rounded-[var(--radius-sm)]" />
          <Skeleton className="h-10 w-36 rounded-[var(--radius-sm)]" />
        </div>
      </div>
    </div>
  );
}

/**
 * Skeletal view for Internship Match tab.
 */
export function JobMatchSkeleton() {
  return (
    <div className="space-y-5 max-w-5xl animate-fadeIn">
      {/* Controls Card */}
      <div className="plasma-card p-5 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-60" />
          </div>
          <Skeleton className="h-10 w-48 rounded-[var(--radius-sm)]" />
        </div>
      </div>

      {/* Matched Listings */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <InternshipCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

/**
 * Skeletal view for Employer Institutes list.
 */
export function InstitutesListSkeleton() {
  return (
    <div className="space-y-5 max-w-5xl animate-fadeIn">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-9 w-28 rounded-[var(--radius-sm)]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="plasma-card p-5 space-y-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-[var(--radius-sm)]" />
              <div className="space-y-1.5 flex-1">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-4/5" />
            <div className="flex justify-between items-center pt-2 border-t border-[var(--border)]">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
