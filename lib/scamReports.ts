import mongoose from "mongoose";
import Internship from "@/models/Internship";
import InternshipReport from "@/models/InternshipReport";
import User from "@/models/User";
import {
  REPORT_CONFIDENCE_MAX,
  REPORT_CONFIDENCE_MIN,
  REPORT_REASON_MAX,
  REPORT_VIA,
  type ModeratorScamReports,
  type PublicScamReport,
  type ReportVia,
  type ScamReportSummary,
} from "@/types/scamReport";

/** Newest reports shown to students / moderators; the count and average always cover all of them. */
export const REPORT_LIST_LIMIT = 50;

export type ReportInput = { confidence: number; reason: string | null; via: ReportVia };
export type ParsedReport = ({ ok: true } & ReportInput) | { ok: false; error: string };

/** Validates the request body: confidence is a whole number in range, the reason is optional text, `via` defaults to "detail". */
export function parseReportBody(body: unknown): ParsedReport {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Invalid request" };
  const b = body as Record<string, unknown>;
  const confidence = typeof b.confidence === "number" ? b.confidence : Number.NaN;
  if (!Number.isInteger(confidence) || confidence < REPORT_CONFIDENCE_MIN || confidence > REPORT_CONFIDENCE_MAX) {
    return { ok: false, error: `Confidence must be a whole number from ${REPORT_CONFIDENCE_MIN} to ${REPORT_CONFIDENCE_MAX}` };
  }
  let reason: string | null = null;
  if (b.reason !== undefined && b.reason !== null) {
    if (typeof b.reason !== "string") return { ok: false, error: "Reason must be text" };
    const trimmed = b.reason.trim();
    if (trimmed.length > REPORT_REASON_MAX) return { ok: false, error: `Reason is too long (max ${REPORT_REASON_MAX} characters)` };
    reason = trimmed || null;
  }
  const via = REPORT_VIA.includes(b.via as ReportVia) ? (b.via as ReportVia) : "detail";
  return { ok: true, confidence, reason, via };
}

const iso = (d: unknown) => (d instanceof Date ? d.toISOString() : new Date(String(d)).toISOString());
const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

export type SubmitOutcome =
  | { ok: true; created: boolean; count: number; reportId: string }
  | { ok: false; status: number; error: string };

/**
 * Files (or edits) the student's report on a listing in `internships`, then refreshes the listing's `reports` field.
 * One report per student per listing: a second submission replaces confidence and reason and does not add to the count.
 * The count is recounted from `internships.reports` instead of incremented, so a failure between the two writes repairs
 * itself on the next report.
 */
export async function submitScamReport(internshipId: string, userId: string, input: ReportInput): Promise<SubmitOutcome> {
  const _id = new mongoose.Types.ObjectId(internshipId);
  const uid = new mongoose.Types.ObjectId(userId);

  const listing = await Internship.findOne({ _id, isActive: true })
    .select("name company applyLink source moderation.score moderation.scamDetails.decision")
    .lean();
  if (!listing) return { ok: false, status: 404, error: "Internship not found" };
  if (listing.source === "ifind") return { ok: false, status: 400, error: "Reports are for listings from other sites" };

  const applied = await User.exists({ _id: uid, "appliedInternships.internshipId": _id });
  const doc = {
    $set: { confidence: input.confidence, reason: input.reason, via: input.via },
    $setOnInsert: {
      hadApplied: Boolean(applied),
      snapshot: {
        name: listing.name ?? null,
        company: listing.company ?? null,
        applyLink: listing.applyLink ?? null,
        source: listing.source ?? null,
        systemScore: typeof listing.moderation?.score === "number" ? listing.moderation.score : null,
        systemDecision: listing.moderation?.scamDetails?.decision ?? null,
      },
    },
  };

  let report;
  let created = false;
  try {
    const raw = await InternshipReport.findOneAndUpdate({ internshipId: _id, userId: uid }, doc, {
      upsert: true,
      returnDocument: "after",
      includeResultMetadata: true,
      setDefaultsOnInsert: true,
    });
    report = raw.value;
    created = raw.lastErrorObject?.updatedExisting === false;
  } catch (error) {
    // Two taps at once: the loser's upsert hits the unique index. The winner's report is the one that counts.
    if (typeof error === "object" && error && "code" in error && error.code === 11000) {
      report = await InternshipReport.findOne({ internshipId: _id, userId: uid });
    } else throw error;
  }
  if (!report) return { ok: false, status: 500, error: "Unable to save the report" };

  const count = await InternshipReport.countDocuments({ internshipId: _id });
  await Internship.updateOne(
    { _id },
    { $set: { "reports.count": count }, $addToSet: { "reports.ids": report._id } },
    { timestamps: false },
  );
  return { ok: true, created, count, reportId: String(report._id) };
}

/** Everything students may see: confidence, reason and date, never who wrote it. `mine` marks the viewer's own report. */
export async function listPublicReports(internshipId: string, viewerId?: string | null): Promise<ScamReportSummary> {
  const _id = new mongoose.Types.ObjectId(internshipId);
  const [stats, rows] = await Promise.all([
    InternshipReport.aggregate<{ _id: null; count: number; avg: number }>([
      { $match: { internshipId: _id } },
      { $group: { _id: null, count: { $sum: 1 }, avg: { $avg: "$confidence" } } },
    ]),
    InternshipReport.find({ internshipId: _id }).sort({ createdAt: -1 }).limit(REPORT_LIST_LIMIT).lean(),
  ]);
  const shaped: PublicScamReport[] = rows.map((r) => ({
    id: String(r._id),
    confidence: r.confidence,
    reason: r.reason ?? null,
    createdAt: iso(r.createdAt),
    mine: Boolean(viewerId) && String(r.userId) === viewerId,
  }));
  const own = shaped.find((r) => r.mine) ?? null;
  return {
    count: stats[0]?.count ?? 0,
    avgConfidence: stats[0] ? Math.round(stats[0].avg * 10) / 10 : null,
    reports: shaped,
    mine: own ?? (viewerId ? await ownReport(_id, viewerId) : null),
  };
}

/** The viewer's own report when it is older than the newest REPORT_LIST_LIMIT. */
async function ownReport(internshipId: mongoose.Types.ObjectId, viewerId: string): Promise<PublicScamReport | null> {
  if (!mongoose.isValidObjectId(viewerId)) return null;
  const r = await InternshipReport.findOne({ internshipId, userId: new mongoose.Types.ObjectId(viewerId) }).lean();
  return r ? { id: String(r._id), confidence: r.confidence, reason: r.reason ?? null, createdAt: iso(r.createdAt), mine: true } : null;
}

/** Moderator view of the same reports, with the reporter and the listing snapshot. Read-only: no write path exists for it. */
export async function listModeratorReports(internshipId: string): Promise<ModeratorScamReports> {
  const _id = new mongoose.Types.ObjectId(internshipId);
  const [total, rows] = await Promise.all([
    InternshipReport.countDocuments({ internshipId: _id }),
    InternshipReport.find({ internshipId: _id }).sort({ createdAt: -1 }).limit(200).lean(),
  ]);
  const users = await User.find({ _id: { $in: rows.map((r) => r.userId) } }).select("name username email").lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return {
    count: total,
    avgConfidence: mean(rows.map((r) => r.confidence)),
    reports: rows.map((r) => {
      const u = byId.get(String(r.userId));
      return {
        id: String(r._id),
        confidence: r.confidence,
        reason: r.reason ?? null,
        via: r.via,
        hadApplied: Boolean(r.hadApplied),
        createdAt: iso(r.createdAt),
        updatedAt: iso(r.updatedAt),
        reporter: { id: String(r.userId), name: u?.name ?? null, username: u?.username ?? null, email: u?.email ?? null },
        snapshot: {
          name: r.snapshot?.name ?? null,
          company: r.snapshot?.company ?? null,
          applyLink: r.snapshot?.applyLink ?? null,
          source: r.snapshot?.source ?? null,
          systemScore: r.snapshot?.systemScore ?? null,
          systemDecision: r.snapshot?.systemDecision ?? null,
        },
      };
    }),
  };
}
