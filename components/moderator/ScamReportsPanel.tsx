"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Flag } from "lucide-react";
import type { ModeratorScamReports } from "@/types/scamReport";

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

/** Read-only list of the student scam reports on one published listing. Loads when opened; nothing here can change a report. */
export function ScamReportsPanel({ internshipId, count }: { internshipId: string; count: number }) {
    const [open, setOpen] = useState(false);
    const [data, setData] = useState<ModeratorScamReports | null>(null);
    const [error, setError] = useState<string | null>(null);

    const toggle = async () => {
        const next = !open;
        setOpen(next);
        if (!next || data) return;
        try {
            const res = await fetch(`/api/moderator/internships/${internshipId}/reports`, { credentials: "include" });
            const json = (await res.json()) as { success: boolean; data?: ModeratorScamReports; error?: string };
            if (!json.success || !json.data) throw new Error(json.error || "Unable to load reports");
            setData(json.data);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to load reports");
        }
    };

    return (
        <div className="rounded-[var(--radius-sm)] border border-amber-300 bg-amber-50">
            <button type="button" onClick={() => void toggle()} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-amber-900">
                {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                <Flag className="h-3.5 w-3.5" />
                {count} student {count === 1 ? "report" : "reports"}
                {data?.avgConfidence != null && <span className="font-normal">· average confidence {Math.round(data.avgConfidence)}%</span>}
            </button>
            {open && (
                <div className="space-y-2 border-t border-amber-200 px-3 py-2.5">
                    {error && <p className="text-xs text-red-600">{error}</p>}
                    {!data && !error && <p className="text-xs text-[var(--text-3)]">Loading…</p>}
                    {data?.reports.map((r) => (
                        <div key={r.id} className="rounded-[var(--radius-sm)] bg-white/80 p-2.5 text-xs text-[var(--text)]">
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
                    {data && data.count > data.reports.length && <p className="text-[10px] text-[var(--text-3)]">Showing the newest {data.reports.length} of {data.count}.</p>}
                </div>
            )}
        </div>
    );
}
