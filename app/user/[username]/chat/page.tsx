"use client";

import { ResumeChatTab } from "@/components/dashboard/ResumeChatTab";
import { ChatSkeleton } from "@/components/ui/Skeleton";
import { useStudentDashboard } from "@/hooks/useStudentDashboard";

export default function ChatPage() {
  const { data, error } = useStudentDashboard();
  
  if (!data) {
    if (error) {
      return (
        <main className="min-h-screen grid place-items-center text-sm text-[var(--danger)]">
          {error}
        </main>
      );
    }
    return <ChatSkeleton />;
  }

  return (
    <>
      <ResumeChatTab />
    </>
  );
}
