import mongoose, { type Document, type Model, Schema } from "mongoose";
import { REPORT_CONFIDENCE_MAX, REPORT_CONFIDENCE_MIN, REPORT_REASON_MAX, REPORT_VIA, type ReportVia } from "@/types/scamReport";

export interface IInternshipReport extends Document {
    internshipId: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    /** 1-100: how sure the student is that the listing is a scam. */
    confidence: number;
    reason: string | null;
    via: ReportVia;
    hadApplied: boolean;
    /** The listing as reported, so the report still makes sense after the listing is edited, expired or removed. */
    snapshot: {
        name?: string | null;
        company?: string | null;
        applyLink?: string | null;
        source?: string | null;
        systemScore?: number | null;
        systemDecision?: string | null;
    };
    createdAt: Date;
    updatedAt: Date;
}

const SnapshotSchema = new Schema(
    {
        name: { type: String, default: null },
        company: { type: String, default: null },
        applyLink: { type: String, default: null },
        source: { type: String, default: null },
        systemScore: { type: Number, default: null },
        systemDecision: { type: String, default: null },
    },
    { _id: false },
);

const InternshipReportSchema = new Schema<IInternshipReport>(
    {
        internshipId: { type: Schema.Types.ObjectId, ref: "Internship", required: true },
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        confidence: { type: Number, required: true, min: REPORT_CONFIDENCE_MIN, max: REPORT_CONFIDENCE_MAX },
        reason: { type: String, default: null, maxlength: REPORT_REASON_MAX, trim: true },
        via: { type: String, enum: REPORT_VIA, default: "detail" },
        hadApplied: { type: Boolean, default: false },
        snapshot: { type: SnapshotSchema, default: () => ({}) },
    },
    { timestamps: true, collection: "internships.reports" },
);
// One report per student per listing (a second submission edits it); and the per-listing read.
InternshipReportSchema.index({ internshipId: 1, userId: 1 }, { unique: true });
InternshipReportSchema.index({ internshipId: 1, createdAt: -1 });
InternshipReportSchema.index({ userId: 1, createdAt: -1 });

if (process.env.NODE_ENV !== "production" && mongoose.models.InternshipReport) delete mongoose.models.InternshipReport;

const InternshipReport: Model<IInternshipReport> =
    mongoose.models.InternshipReport || mongoose.model<IInternshipReport>("InternshipReport", InternshipReportSchema);
export default InternshipReport;
