import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { hit, RULES, tooManyRequests } from "@/lib/rateLimit";
import { listPublicReports, parseReportBody, submitScamReport } from "@/lib/scamReports";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

const fail = (error: string, status: number) => NextResponse.json({ success: false, error }, { status });

/**
 * What other students said about a listing: confidence, reason and date, never who wrote it.
 * Open to visitors like the listing itself; a signed-in student also gets their own report back (`mine`).
 */
export async function GET(req: NextRequest, { params }: Ctx) {
    try {
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return fail("Internship not found", 404);
        await connectDB();
        const session = await getSession(req).catch(() => null);
        const data = await listPublicReports(id, session && mongoose.isValidObjectId(session.userId) ? session.userId : null);
        return NextResponse.json({ success: true, data });
    } catch (error) {
        console.error("[internships/report/get]", error);
        return fail("Unable to load reports", 500);
    }
}

/** A signed-in student reports a listing as a scam: { confidence: 1-100, reason?: text, via?: "apply_prompt" | "detail" }. A second call edits their report. */
export async function POST(req: NextRequest, { params }: Ctx) {
    try {
        const session = await getSession(req);
        if (!session || !mongoose.isValidObjectId(session.userId)) return fail("Sign in to report a listing", 401);
        const { id } = await params;
        if (!mongoose.isValidObjectId(id)) return fail("Internship not found", 404);

        const parsed = parseReportBody(await req.json().catch(() => null));
        if (!parsed.ok) return fail(parsed.error, 400);

        await connectDB();
        const limited = await hit("scam-report", session.userId, RULES.scamReport);
        if (!limited.ok) return tooManyRequests(limited.retryAfter);

        const out = await submitScamReport(id, session.userId, parsed);
        if (!out.ok) return fail(out.error, out.status);
        return NextResponse.json({ success: true, data: { created: out.created, count: out.count } }, { status: out.created ? 201 : 200 });
    } catch (error) {
        console.error("[internships/report/post]", error);
        return fail("Unable to save the report", 500);
    }
}
