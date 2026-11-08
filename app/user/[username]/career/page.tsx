"use client";

import { CareerAssistantTab } from "@/components/dashboard/CareerAssistantTab";
import { CareerAssistantSkeleton } from "@/components/ui/Skeleton";
import { useStudentDashboard } from "@/hooks/useStudentDashboard";

export default function CareerPage() {
  const { data, error } = useStudentDashboard();
  
  if (!data) {
    if (error) {
      return (
        <main className="min-h-screen grid place-items-center text-sm text-[var(--danger)]">
          {error}
        </main>
      );
    }
    return <CareerAssistantSkeleton />;
  }

  return (
    <>
      <CareerAssistantTab />
    </>
  );
}
