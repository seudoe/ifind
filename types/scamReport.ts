/** Student scam reports on listings in the `internships` collection (stored in `internships.reports`). */

export const REPORT_REASON_MAX = 1000;
/** The slider: how sure the student is that the listing is a scam, on the same 0-100 scale as the stored scam score. */
export const REPORT_CONFIDENCE_MIN = 1;
export const REPORT_CONFIDENCE_MAX = 100;
export const REPORT_CONFIDENCE_DEFAULT = 50;
/** Where in the app the student filed the report. */
export const REPORT_VIA = ["apply_prompt", "detail"] as const;
export type ReportVia = (typeof REPORT_VIA)[number];

/** What `internships.reports` documents look like to other students: no names, no ids of people. */
export interface PublicScamReport {
  id: string;
  confidence: number;
  reason: string | null;
  createdAt: string;
  /** True for the signed-in student's own report. */
  mine: boolean;
}

export interface ScamReportSummary {
  count: number;
  /** Mean of the students' confidence values, null when there are no reports. */
  avgConfidence: number | null;
  reports: PublicScamReport[];
  /** The signed-in student's own report, if any (prefills the dialog). */
  mine: PublicScamReport | null;
}

/** Moderator view: read-only, and it names the reporter. */
export interface ModeratorScamReport {
  id: string;
  confidence: number;
  reason: string | null;
  via: ReportVia;
  /** Whether the student had marked this listing as applied when they reported it. */
  hadApplied: boolean;
  createdAt: string;
  updatedAt: string;
  reporter: { id: string; name: string | null; username: string | null; email: string | null } | null;
  /** The listing as it was when reported, with the iFind scam score at that moment. */
  snapshot: {
    name: string | null;
    company: string | null;
    applyLink: string | null;
    source: string | null;
    systemScore: number | null;
    systemDecision: string | null;
  };
}

export interface ModeratorScamReports {
  count: number;
  avgConfidence: number | null;
  reports: ModeratorScamReport[];
}
