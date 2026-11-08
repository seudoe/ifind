"use client";

import { JobMatchTab } from "@/components/dashboard/JobMatchTab";
import { JobMatchSkeleton } from "@/components/ui/Skeleton";
import { useStudentDashboard } from "@/hooks/useStudentDashboard";

export default function JobMatchPage() {
  const { data, error } = useStudentDashboard();
  
  if (!data) {
    if (error) {
      return (
        <main className="min-h-screen grid place-items-center text-sm text-[var(--danger)]">
          {error}
        </main>
      );
    }
    return <JobMatchSkeleton />;
  }

  return (
    <>
      <JobMatchTab />
    </>
  );
}
