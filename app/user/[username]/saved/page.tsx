"use client";

import { SavedTab }       from "@/components/dashboard/SavedTab";
import { SavedSkeleton }   from "@/components/ui/Skeleton";
import { useStudentDashboard } from "@/hooks/useStudentDashboard";

export default function SavedPage() {
  const { data, error } = useStudentDashboard();
  if (!data) {
    if (error) {
      return (
        <main className="min-h-screen grid place-items-center text-sm text-[var(--danger)]">
          {error}
        </main>
      );
    }
    return <SavedSkeleton />;
  }
  return (
    <>
      <SavedTab internships={data.saved} user={data.user} />
    </>
  );
}
