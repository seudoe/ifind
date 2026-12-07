"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useOptionalStudent } from "@/components/student/StudentProvider";
import { setReportCount } from "@/lib/scamReportCounts";
import { getInternshipId } from "@/lib/utils";
import type { Internship } from "@/types";
import {
  REPORT_CONFIDENCE_DEFAULT,
  REPORT_CONFIDENCE_MAX,
  REPORT_CONFIDENCE_MIN,
  REPORT_REASON_MAX,
  type ReportVia,
  type ScamReportSummary,
} from "@/types/scamReport";

/** Fired after a report is saved, so the reports list in the detail pop-up (a different component) reloads. */
export const SCAM_REPORTED_EVENT = "ifind:scam-reported";

export function confidenceLabel(value: number): string {
  if (value >= 85) return "Almost certain";
  if (value >= 65) return "Very likely a scam";
  if (value >= 40) return "Suspicious";
  return "Just a feeling";
}

interface Props {
  internship: Internship;
  open: boolean;
  onClose: () => void;
  via: ReportVia;
  onReported?: (count: number) => void;
}

/** "Report scam": how sure the student is (slider, same 0-100 scale as our own scam score) and an optional reason. */
export function ScamReportDialog({ internship, open, onClose, via, onReported }: Props) {
  const id = getInternshipId(internship);
  const signedIn = Boolean(useOptionalStudent()?.data?.user);
  const [confidence, setConfidence] = useState(REPORT_CONFIDENCE_DEFAULT);
  const [reason, setReason] = useState("");
  const [existing, setExisting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reopening after an earlier report edits it instead of starting blank
  useEffect(() => {
    if (!open || !signedIn) return;
    let cancelled = false;
    fetch(`/api/internships/${id}/report`, { credentials: "include" })
      .then((r) => r.json())
      .then((j: { success: boolean; data?: ScamReportSummary }) => {
        if (cancelled) return;
        const mine = j.success ? j.data?.mine : null;
        setExisting(Boolean(mine));
        setConfidence(mine?.confidence ?? REPORT_CONFIDENCE_DEFAULT);
        setReason(mine?.reason ?? "");
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [open, signedIn, id]);

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/internships/${id}/report`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confidence, reason: reason.trim() || undefined, via }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not send the report");
      toast.success(existing ? "Report updated" : "Thanks. Your report was sent to the moderators");
      if (typeof json.data?.count === "number") setReportCount(id, json.data.count);
      window.dispatchEvent(new CustomEvent(SCAM_REPORTED_EVENT, { detail: { id } }));
      onReported?.(json.data?.count ?? 0);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the report");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={existing ? "Update your scam report" : "Report this listing as a scam"}
      description={`${internship.name} · ${internship.company}`}
    >
      <div onClick={(e) => e.stopPropagation()} className="space-y-4">
        {!signedIn ? (
          <p className="text-sm text-[var(--text-2)]">Sign in as a student to report a listing.</p>
        ) : (
          <>
            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="scam-confidence" className="text-xs font-bold text-[var(--heading)]">How sure are you?</label>
                <span className="text-xs font-mono text-[var(--text-2)]">{confidence}% · {confidenceLabel(confidence)}</span>
              </div>
              <input
                id="scam-confidence"
                type="range"
                min={REPORT_CONFIDENCE_MIN}
                max={REPORT_CONFIDENCE_MAX}
                step={1}
                value={confidence}
                onChange={(e) => setConfidence(Number(e.target.value))}
                className="mt-2 w-full accent-[var(--danger)]"
              />
              <div className="flex justify-between text-[10px] text-[var(--text-3)]"><span>Not sure</span><span>Certain it is a scam</span></div>
            </div>

            <div>
              <label htmlFor="scam-reason" className="text-xs font-bold text-[var(--heading)]">
                What made you suspicious? <span className="font-normal text-[var(--text-3)]">(optional)</span>
              </label>
              <textarea
                id="scam-reason"
                value={reason}
                maxLength={REPORT_REASON_MAX}
                onChange={(e) => setReason(e.target.value)}
                rows={4}
                placeholder="For example: asked for a fee, the company site does not exist, the link goes somewhere else"
                className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-2.5 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
              />
              <p className="text-right text-[10px] text-[var(--text-3)]">{reason.length}/{REPORT_REASON_MAX}</p>
              <p className="text-[10px] text-[var(--text-3)]">Other students will see your reason and confidence, but not your name. Moderators can see who reported.</p>
            </div>
          </>
        )}
        {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
          {signedIn && (
            <Button variant="danger" size="sm" loading={saving} onClick={() => void submit()}>
              {existing ? "Update report" : "Report"}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
