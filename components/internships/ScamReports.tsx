"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Flag } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { confidenceLabel, SCAM_REPORTED_EVENT, ScamReportDialog } from "@/components/internships/ScamReportDialog";
import { useReportCount } from "@/lib/scamReportCounts";
import { formatDate, getInternshipId } from "@/lib/utils";
import type { Internship } from "@/types";
import type { ScamReportSummary } from "@/types/scamReport";

const FIRST = 3;

/**
 * In the internship pop-up: what other students said about this listing, and the way to add a report.
 * Shows the listing's stored count at once; the comments load only when there is something to show.
 */
export function ScamReports({ internship }: { internship: Internship }) {
  const id = getInternshipId(internship);
  const [summary, setSummary] = useState<ScamReportSummary | null>(null);
  const [reloads, setReloads] = useState(0);
  const [dialog, setDialog] = useState(false);
  const [all, setAll] = useState(false);
  const shared = useReportCount(id, internship.reports?.count);
  const count = Math.max(summary?.count ?? 0, shared);
  // Load the comments when the listing has reports, or after this student (or the apply prompt) adds one
  const wanted = shared > 0 || reloads > 0;

  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    fetch(`/api/internships/${id}/report`, { credentials: "include" })
      .then((res) => res.json())
      .then((json: { success: boolean; data?: ScamReportSummary }) => { if (!cancelled && json.success && json.data) setSummary(json.data); })
      .catch(() => undefined); // the listing stays usable without the comments
    return () => { cancelled = true; };
  }, [id, wanted, reloads]);

  useEffect(() => {
    const onReported = (e: Event) => { if ((e as CustomEvent<{ id: string }>).detail?.id === id) setReloads((n) => n + 1); };
    window.addEventListener(SCAM_REPORTED_EVENT, onReported);
    return () => window.removeEventListener(SCAM_REPORTED_EVENT, onReported);
  }, [id]);

  // iFind-posted listings are checked by our own moderators; reports are for listings that come from other sites
  if (internship.source === "ifind") return null;

  const shown = summary ? (all ? summary.reports : summary.reports.slice(0, FIRST)) : [];
  return (
    <div>
      {count > 0 ? (
        <div className="rounded-[var(--radius-sm)] border border-amber-300 bg-amber-50 p-3.5 text-amber-900">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="text-sm font-bold">{count} {count === 1 ? "student has" : "students have"} reported this listing as a scam</p>
                {summary?.avgConfidence != null && (
                  <p className="text-xs">Average confidence {Math.round(summary.avgConfidence)}% · {confidenceLabel(summary.avgConfidence)}</p>
                )}
              </div>
            </div>
            <Button variant="secondary" size="sm" className="shrink-0" onClick={() => setDialog(true)}>
              <Flag className="h-3 w-3" /> {summary?.mine ? "Edit mine" : "Report"}
            </Button>
          </div>
          {shown.length > 0 && (
            <ul className="mt-3 space-y-2">
              {shown.map((r) => (
                <li key={r.id} className="rounded-[var(--radius-sm)] bg-white/70 p-2.5 text-xs text-[var(--text)]">
                  <div className="flex items-center justify-between text-[10px] text-[var(--text-3)]">
                    <span className="font-semibold text-amber-800">{r.mine ? "You" : "A student"} · {r.confidence}% sure</span>
                    <span>{formatDate(r.createdAt)}</span>
                  </div>
                  {r.reason ? <p className="mt-1 whitespace-pre-line break-words">{r.reason}</p> : <p className="mt-1 italic text-[var(--text-3)]">No reason given</p>}
                </li>
              ))}
            </ul>
          )}
          {summary && summary.reports.length > FIRST && (
            <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 text-xs font-semibold underline">
              {all ? "Show fewer" : `Show all ${summary.reports.length}`}
            </button>
          )}
          <p className="mt-2 text-[10px] text-amber-800/80">These are opinions from other students and not confirmed by iFind. Check the company before you share any personal details or pay anything.</p>
        </div>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setDialog(true)}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-3)] hover:text-[var(--danger)]"
          >
            <Flag className="h-3 w-3" /> Report this listing as a scam
          </button>
        </div>
      )}
      <ScamReportDialog internship={internship} open={dialog} onClose={() => setDialog(false)} via="detail" />
    </div>
  );
}
