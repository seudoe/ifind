"use client";

import { SettingsTab }      from "@/components/dashboard/SettingsTab";
import { SettingsSkeleton } from "@/components/ui/Skeleton";
import { useStudentDashboard } from "@/hooks/useStudentDashboard";

export default function SettingsPage() {
  const { data, error } = useStudentDashboard();
  if (!data) {
    if (error) {
      return (
        <main className="min-h-screen grid place-items-center text-sm text-[var(--danger)]">
          {error}
        </main>
      );
    }
    return <SettingsSkeleton />;
  }
  return (
    <>
      <SettingsTab user={data.user} />
    </>
  );
}
