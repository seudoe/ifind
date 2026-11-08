"use client";

import { ResumeTab }      from "@/components/dashboard/ResumeTab";
import { ResumeSkeleton }   from "@/components/ui/Skeleton";
import { useStudentDashboard } from "@/hooks/useStudentDashboard";

export default function ResumePage() {
  const { data, error } = useStudentDashboard();
  if (!data) {
    if (error) {
      return (
        <main className="min-h-screen grid place-items-center text-sm text-[var(--danger)]">
          {error}
        </main>
      );
    }
    return <ResumeSkeleton />;
  }
  return (
    <>
      <ResumeTab user={data.user} />
    </>
  );
}
