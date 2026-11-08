"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { StudentProvider, useStudent } from "@/components/student/StudentProvider";
import { StudentShell } from "@/components/student/StudentShell";
import { LinkedInConnectDialog } from "@/components/student/LinkedInConnectDialog";
import { LinkedInReviewDialog } from "@/components/student/LinkedInReviewDialog";
import type { User } from "@/types";

type Notice = { kind: "error" | "ok"; text: string } | null;

/** OAuth round-trips (LinkedIn connect) report back through ?error= / ?linked=1; shown inline so no toaster timing can hide it. */
function readNotice(): Notice {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search);
  const err = q.get("error");
  if (err) return { kind: "error", text: err };
  if (q.get("linked") === "1") return { kind: "ok", text: "LinkedIn connected." };
  return null;
}

function Gate({ children }: { children: React.ReactNode }) {
  const { data, cachedUser } = useStudent();
  const params = useParams();
  const username = (params?.username as string) || "me";
  const [notice, setNotice] = useState<Notice>(readNotice);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has("error") || q.has("linked")) {
      q.delete("error"); q.delete("linked");
      window.history.replaceState(null, "", window.location.pathname + (q.size ? `?${q}` : ""));
    }
  }, []);

  // Display user: real live data > cached flash storage > immediate fallback shell
  const displayUser: User = data?.user || ((cachedUser ? {
    _id: cachedUser._id || "cached",
    name: cachedUser.name || username,
    username: cachedUser.username || username,
    email: cachedUser.email || "",
    role: (cachedUser.role as "user" | "admin") || "user",
    profilePicture: cachedUser.profilePicture || null,
    profileCompletionScore: cachedUser.profileCompletionScore ?? 20,
    phone: cachedUser.phone || null,
    city: cachedUser.city || null,
    state: cachedUser.state || null,
    country: cachedUser.country || null,
    skills: cachedUser.skills || [],
    appliedInternships: [],
    savedInternships: [],
    resume: { driveFileId: null, driveViewLink: null, uploadedAt: null },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } : {
    _id: "init",
    name: username,
    username,
    email: "",
    role: "user",
    profilePicture: null,
    profileCompletionScore: 20,
    phone: null,
    city: null,
    state: null,
    country: null,
    skills: [],
    appliedInternships: [],
    savedInternships: [],
    resume: { driveFileId: null, driveViewLink: null, uploadedAt: null },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }) as User);

  return (
    <StudentShell user={displayUser}>
      {notice && (
        <div role="alert" className={`mx-4 mt-4 flex items-start justify-between gap-3 rounded-[var(--radius-sm)] border p-3 text-sm md:mx-6 ${notice.kind === "error" ? "border-[var(--danger)] text-[var(--danger)]" : "border-[var(--primary)] text-[var(--primary)]"}`}>
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="font-bold">×</button>
        </div>
      )}
      {children}
      {data?.user && <LinkedInConnectDialog user={data.user} />}
      {data?.user && <LinkedInReviewDialog user={data.user} />}
    </StudentShell>
  );
}

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <StudentProvider>
      <Gate>{children}</Gate>
    </StudentProvider>
  );
}
