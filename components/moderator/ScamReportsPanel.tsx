"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, Flag } from "lucide-react";
import type { ModeratorScamReports } from "@/types/scamReport";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

/**
 * Read-only list of the student scam reports on one published listing, loaded when it appears.
 * Used expanded on the Analyze page and inside the collapsible panel on queue cards. Nothing here can change a report.
 */
export function ScamReportList({ internshipId }: { internshipId: string }) {
    const [data, setData] = useState<ModeratorScamReports | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        fetch(`/api/moderator/internships/${internshipId}/reports`, { credentials: "include" })
            .then((res) => res.json())
            .then((json: { success: boolean; data?: ModeratorScamReports; error?: string }) => {
                if (cancelled) return;
                if (!json.success || !json.data) setError(json.error || "Unable to load reports");
                else setData(json.data);
            })
            .catch(() => { if (!cancelled) setError("Unable to load reports"); });
        return () => { cancelled = true; };
    }, [internshipId]);

    if (error) return <p className="text-xs text-red-600">{error}</p>;
    if (!data) return <p className="text-xs text-[var(--text-3)]">Loading…</p>;
    if (data.count === 0) return <p className="text-sm text-[var(--text-3)]">No student has reported this listing.</p>;
    return (
        <div className="space-y-2">
            <p className="text-xs text-[var(--text-2)]">
                {data.count} {data.count === 1 ? "report" : "reports"}
                {data.avgConfidence !== null && <> · average confidence <strong>{Math.round(data.avgConfidence)}%</strong></>}
            </p>
            {data.reports.map((r) => (
                <div key={r.id} className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs text-[var(--text)]">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="font-semibold">
                            {r.reporter?.name || r.reporter?.username || "Unknown student"}
                            {r.reporter?.email && <span className="font-normal text-[var(--text-3)]"> · {r.reporter.email}</span>}
                        </span>
                        <span className="text-[10px] text-[var(--text-3)]">{when(r.createdAt)}{r.updatedAt !== r.createdAt ? " (edited)" : ""}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 text-[10px] text-[var(--text-3)]">
                        <span className="font-semibold text-red-700">{r.confidence}% sure</span>
                        <span>{r.hadApplied ? "had applied" : "had not applied"}</span>
                        <span>filed from {r.via === "apply_prompt" ? "the apply prompt" : "the listing pop-up"}</span>
                        {r.snapshot.systemScore !== null && <span>our score then: {r.snapshot.systemScore}{r.snapshot.systemDecision ? ` (${r.snapshot.systemDecision})` : ""}</span>}
                    </div>
                    <p className="mt-1.5 whitespace-pre-line break-words">{r.reason || <span className="italic text-[var(--text-3)]">No reason given</span>}</p>
                </div>
            ))}
            {data.count > data.reports.length && <p className="text-[10px] text-[var(--text-3)]">Showing the newest {data.reports.length} of {data.count}.</p>}
        </div>
    );
}

/** Collapsible version for the moderation queue cards; the list loads on first open. */
export function ScamReportsPanel({ internshipId, count }: { internshipId: string; count: number }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="rounded-[var(--radius-sm)] border border-amber-300 bg-amber-50">
            <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-amber-900">
                {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                <Flag className="h-3.5 w-3.5" />
                {count} student {count === 1 ? "report" : "reports"}
            </button>
            {open && <div className="border-t border-amber-200 px-3 py-2.5"><ScamReportList internshipId={internshipId} /></div>}
        </div>
    );
}
