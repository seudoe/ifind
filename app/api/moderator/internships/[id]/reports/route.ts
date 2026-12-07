import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getModSession } from "@/lib/moderatorAuth";
import { listModeratorReports } from "@/lib/scamReports";
import { isObjectId } from "@/lib/validate";

export const runtime = "nodejs";

/** Read-only: the student scam reports on one listing, with who reported it. There is deliberately no PATCH or DELETE here. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const session = await getModSession();
        if (!session || !session.isVerified) return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
        const { id } = await params;
        if (!isObjectId(id)) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
        await connectDB();
        return NextResponse.json({ success: true, data: await listModeratorReports(id) });
    } catch (error) {
        console.error("[moderator/internships/reports]", error);
        return NextResponse.json({ success: false, error: "Unable to load reports" }, { status: 500 });
    }
}
