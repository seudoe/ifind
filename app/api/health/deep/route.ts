import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { checkCompanions, configuredFeatures, healthSecretMatches } from "@/lib/deepHealth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Deployment self-check for the production tests (IPD/prod-tests). Send the HEALTH_CHECK_SECRET value as x-health-secret.
 * Without it, or while the variable is unset, the route answers 404 so it is indistinguishable from not existing.
 */
export async function GET(request: NextRequest) {
  if (!healthSecretMatches(request.headers.get("x-health-secret"))) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  const database = async () => {
    const started = Date.now();
    try {
      await connectDB();
      await mongoose.connection.db!.admin().ping();
      return { ok: true, ms: Date.now() - started };
    } catch {
      return { ok: false, ms: Date.now() - started };
    }
  };

  const [db, services] = await Promise.all([database(), checkCompanions()]);
  const ok = db.ok && Object.values(services).every((s) => s.ok);
  return NextResponse.json(
    { success: true, data: { ok, instance: process.env.INSTANCE || "local", database: db, services, features: configuredFeatures() } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
