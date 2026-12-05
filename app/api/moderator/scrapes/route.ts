import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { getModSession } from "@/lib/moderatorAuth";
import { summarize } from "@/lib/scrapeStats";
import type { ScrapeSource } from "@/types/scrape";

export const runtime = "nodejs";

const PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;
// Only what summarize() reads, so charting a long period doesn't load whole documents
const STATS_FIELDS = Object.fromEntries(
    ["id", "scraped", "saved", "duplicate", "rejected", "errors", "statusCounts", "scoreHistogram", "topTriggeredRules",
        "scrapeSeconds", "pipelineSeconds", "scraperError", "pipelineError", "detectorFailed", "emptyResult"]
        .map((f) => [`sources.${f}`, 1]),
);

const positiveInt = (value: string | null, fallback: number) => {
    const n = parseInt(value ?? "", 10);
    return Number.isNaN(n) || n < 1 ? fallback : n;
};

// GET /api/moderator/scrapes?days=30&source=all&page=1&limit=10
// → one page of the runs started in the last N days (newest first), their total count, and chart statistics
//   covering the whole period.
export async function GET(request: NextRequest) {
    try {
        const session = await getModSession();
        if (!session || !session.isVerified) {
            return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
        }

        const params = request.nextUrl.searchParams;
        const days = Math.min(positiveInt(params.get("days"), 30), 365);
        const limit = Math.min(positiveInt(params.get("limit"), PAGE_SIZE), MAX_PAGE_SIZE);
        const source = params.get("source") || "all";
        const since = new Date(Date.now() - days * 86_400_000);

        await connectDB();
        const db = mongoose.connection.db;
        if (!db) throw new Error("Database connection not available");

        // Mark any orphaned runs (stuck running for > 20 min) as failed
        const cutoff = new Date(Date.now() - 20 * 60_000);
        await db.collection("scrape.runs").updateMany(
            { status: "running", startedAt: { $lt: cutoff } },
            { $set: { status: "failed", finishedAt: new Date(), error: "Scrape process timed out or was interrupted" } }
        );

        const collection = db.collection("scrape.runs");
        const inPeriod = { startedAt: { $gte: since } };
        // Runs that recorded no source are not listed
        const listed = { ...inPeriod, ...(source === "all" ? { "sources.0": { $exists: true } } : { "sources.id": source }) };

        const [total, forStats] = await Promise.all([
            collection.countDocuments(listed),
            collection.find(inPeriod, { projection: { _id: 0, startedAt: 1, ...STATS_FIELDS } }).toArray(),
        ]);
        const totalPages = Math.max(Math.ceil(total / limit), 1);
        const page = Math.min(positiveInt(params.get("page"), 1), totalPages);
        const data = await collection
            .find(listed)
            .sort({ startedAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .toArray();

        const stats = summarize(forStats as unknown as { startedAt: Date; sources?: ScrapeSource[] }[], source);

        return NextResponse.json({ success: true, days, data, total, page, limit, totalPages, stats });
    } catch (error) {
        console.error("[moderator/scrapes GET]", error);
        return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
    }
}
