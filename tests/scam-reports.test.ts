import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { listModeratorReports, listPublicReports, parseReportBody, submitScamReport } from "../lib/scamReports";
import Internship from "../models/Internship";
import InternshipReport from "../models/InternshipReport";
import User from "../models/User";

let server: { stop: () => Promise<boolean> } | null = null;
const oid = () => new mongoose.Types.ObjectId();

before(async () => {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const mem = await MongoMemoryServer.create();
    server = mem;
    await mongoose.connect(mem.getUri());
    await InternshipReport.syncIndexes();
});
after(async () => {
    await mongoose.disconnect();
    await server?.stop();
});

let n = 0;
const student = async (name = `stu${++n}`) => String((await User.create({ name, username: name, email: `${name}@x.edu` }))._id);
/** A published scraped listing, inserted raw (the live collection is written by the vectoriser, not through the model). */
async function listing(extra: Record<string, unknown> = {}) {
    const _id = oid();
    await Internship.collection.insertOne({
        _id, name: "Data Intern", company: "Acme", applyLink: "https://acme.example/apply", source: "internshala", isActive: true,
        moderation: { status: "auto_approved", score: 42, scamDetails: { decision: "review" } },
        updatedAt: new Date("2026-01-01"), ...extra,
    });
    return String(_id);
}
const input = (confidence = 60, reason: string | null = "asked for a fee") => ({ confidence, reason, via: "detail" as const });

// ── validation ─────────────────────────────────────────────────────────────

test("parseReportBody accepts whole numbers 1-100, trims the reason and defaults via", () => {
    assert.deepEqual(parseReportBody({ confidence: 70, reason: "  fee asked  " }), { ok: true, confidence: 70, reason: "fee asked", via: "detail" });
    assert.deepEqual(parseReportBody({ confidence: 1, via: "apply_prompt" }), { ok: true, confidence: 1, reason: null, via: "apply_prompt" });
    assert.deepEqual(parseReportBody({ confidence: 100, reason: "   " }), { ok: true, confidence: 100, reason: null, via: "detail" });
});

test("parseReportBody rejects bad confidence, long or non-text reasons, and non-objects", () => {
    for (const bad of [0, 101, 50.5, "70", null, undefined, Number.NaN]) assert.equal(parseReportBody({ confidence: bad }).ok, false, String(bad));
    assert.equal(parseReportBody({ confidence: 50, reason: "x".repeat(1001) }).ok, false);
    assert.equal(parseReportBody({ confidence: 50, reason: 5 }).ok, false);
    for (const bad of [null, "x", [], 5]) assert.equal(parseReportBody(bad).ok, false);
    assert.equal(parseReportBody({ confidence: 50, via: "somewhere" }).ok && (parseReportBody({ confidence: 50, via: "somewhere" }) as { via: string }).via, "detail");
});

// ── submitting ─────────────────────────────────────────────────────────────

test("a report is stored, linked from the listing, and does not touch the listing's updatedAt", async () => {
    const id = await listing(), u = await student();
    const out = await submitScamReport(id, u, input(80, "fake company site"));
    assert.equal(out.ok && out.created, true);
    assert.equal(out.ok && out.count, 1);
    const doc = await Internship.collection.findOne({ _id: new mongoose.Types.ObjectId(id) });
    assert.equal(doc?.reports.count, 1);
    assert.equal(doc?.reports.ids.length, 1);
    assert.deepEqual(doc?.updatedAt, new Date("2026-01-01"));
    const report = await InternshipReport.findOne({ internshipId: id }).lean();
    assert.equal(String(report?._id), String(doc?.reports.ids[0]));
    assert.equal(report?.confidence, 80);
    assert.equal(report?.snapshot?.systemScore, 42);
    assert.equal(report?.snapshot?.company, "Acme");
});

test("the same student reporting again edits the report and the count stays 1", async () => {
    const id = await listing(), u = await student();
    await submitScamReport(id, u, input(40, "not sure"));
    const again = await submitScamReport(id, u, input(90, "confirmed, they asked for money"));
    assert.equal(again.ok && again.created, false);
    assert.equal(again.ok && again.count, 1);
    const rows = await InternshipReport.find({ internshipId: id }).lean();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].confidence, 90);
    assert.equal(rows[0].reason, "confirmed, they asked for money");
    const doc = await Internship.collection.findOne({ _id: new mongoose.Types.ObjectId(id) });
    assert.equal(doc?.reports.ids.length, 1);
});

test("two students make the count 2, and two simultaneous taps from one student still make one report", async () => {
    const id = await listing(), a = await student(), b = await student();
    await submitScamReport(id, a, input());
    await submitScamReport(id, b, input(30, null));
    assert.equal((await Internship.collection.findOne({ _id: new mongoose.Types.ObjectId(id) }))?.reports.count, 2);
    const c = await student();
    const both = await Promise.all([submitScamReport(id, c, input(50)), submitScamReport(id, c, input(55))]);
    assert.ok(both.every((r) => r.ok));
    assert.equal(await InternshipReport.countDocuments({ internshipId: id, userId: c }), 1);
    assert.equal((await Internship.collection.findOne({ _id: new mongoose.Types.ObjectId(id) }))?.reports.count, 3);
});

test("unknown, inactive and iFind listings cannot be reported", async () => {
    const u = await student();
    assert.deepEqual(await submitScamReport(String(oid()), u, input()), { ok: false, status: 404, error: "Internship not found" });
    const inactive = await listing({ isActive: false });
    assert.equal((await submitScamReport(inactive, u, input())).ok, false);
    const own = await listing({ source: "ifind" });
    const out = await submitScamReport(own, u, input());
    assert.equal(!out.ok && out.status, 400);
    assert.equal(await InternshipReport.countDocuments({ internshipId: { $in: [inactive, own] } }), 0);
});

test("hadApplied records whether the student had marked the listing as applied", async () => {
    const id = await listing(), u = await student(), v = await student();
    await User.collection.updateOne({ _id: new mongoose.Types.ObjectId(u) }, { $set: { appliedInternships: [{ internshipId: new mongoose.Types.ObjectId(id), appliedAt: new Date(), status: "applied" }] } });
    await submitScamReport(id, u, { ...input(), via: "apply_prompt" });
    await submitScamReport(id, v, input());
    const rows = await InternshipReport.find({ internshipId: id }).lean();
    assert.equal(rows.find((r) => String(r.userId) === u)?.hadApplied, true);
    assert.equal(rows.find((r) => String(r.userId) === u)?.via, "apply_prompt");
    assert.equal(rows.find((r) => String(r.userId) === v)?.hadApplied, false);
});

// ── reading ────────────────────────────────────────────────────────────────

test("students see confidence, reason and date, never who reported; the viewer's own report is marked", async () => {
    const id = await listing(), a = await student("alice"), b = await student("bob");
    await submitScamReport(id, a, input(80, "fee asked"));
    await submitScamReport(id, b, input(40, null));
    const seen = await listPublicReports(id, b);
    assert.equal(seen.count, 2);
    assert.equal(seen.avgConfidence, 60);
    assert.equal(seen.reports.filter((r) => r.mine).length, 1);
    assert.equal(seen.mine?.confidence, 40);
    const text = JSON.stringify(seen);
    for (const secret of ["alice", "bob", "@x.edu", a, b, "userId"]) assert.ok(!text.includes(secret), `leaked ${secret}`);
    const visitor = await listPublicReports(id, null);
    assert.equal(visitor.mine, null);
    assert.ok(visitor.reports.every((r) => !r.mine));
});

test("an empty listing has count 0 and no average", async () => {
    const out = await listPublicReports(await listing(), null);
    assert.deepEqual({ count: out.count, avg: out.avgConfidence, n: out.reports.length }, { count: 0, avg: null, n: 0 });
});

test("moderators see the reporter, the snapshot and the context", async () => {
    const id = await listing(), a = await student("carol");
    await submitScamReport(id, a, { confidence: 95, reason: "asked me to pay", via: "apply_prompt" });
    const out = await listModeratorReports(id);
    assert.equal(out.count, 1);
    assert.equal(out.avgConfidence, 95);
    const r = out.reports[0];
    assert.equal(r.reporter?.name, "carol");
    assert.equal(r.reporter?.email, "carol@x.edu");
    assert.equal(r.reason, "asked me to pay");
    assert.equal(r.via, "apply_prompt");
    assert.equal(r.snapshot.company, "Acme");
    assert.equal(r.snapshot.systemScore, 42);
    assert.equal(r.snapshot.systemDecision, "review");
});
