"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Loader2, ChevronRight, AlertTriangle } from "lucide-react";
import type { ScrapeRun, ScrapeSource } from "@/types/scrape";
import { aggregate, fmtDuration, HIST_KEYS, isCounted, pct, runId, sourceHealth, summarize, type ScrapeSummary } from "@/lib/scrapeStats";
import { Button } from "@/components/ui/Button";
import { Card, COLORS, GroupedBars, HBars, SEEN_COLOR, Stat, StackBar } from "./charts";

const DAY_OPTIONS = [7, 30, 90];

export const statusColor = (s: ScrapeRun["status"]) =>
    s === "done" ? COLORS.green : s === "failed" ? COLORS.red : COLORS.blue;

export const healthColor = (h: "ok" | "warn" | "fail") =>
    h === "ok" ? COLORS.green : h === "warn" ? COLORS.amber : COLORS.red;

const NO_STATS = summarize([]);

export function ScrapesPanel() {
    const { username } = useParams<{ username: string }>();
    const [runs, setRuns] = useState<ScrapeRun[]>([]);
    const [stats, setStats] = useState<ScrapeSummary>(NO_STATS);
    const [total, setTotal] = useState(0);
    const [counted, setCounted] = useState(0); // runs in the period that the statistics cover
    const [excluded, setExcluded] = useState(0); // runs from before the counting fix, all time
    const [days, setDays] = useState(30);
    const [source, setSource] = useState("all");
    const [page, setPage] = useState(1); // the page asked for
    const [shownPage, setShownPage] = useState(1); // the page on screen
    const [attempt, setAttempt] = useState(0); // lets a failed page be asked for again
    const [limit, setLimit] = useState(10);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const controller = new AbortController(); // a slow, outdated response must not overwrite a newer one
        const query = new URLSearchParams({ days: String(days), source, page: String(page) });
        fetch(`/api/moderator/scrapes?${query}`, { credentials: "include", signal: controller.signal })
            .then((r) => (r.ok ? r.json() : Promise.reject()))
            .then((j) => {
                setRuns(j.data ?? []);
                setStats(j.stats ?? NO_STATS);
                setTotal(j.total ?? 0);
                setCounted(j.counted ?? 0);
                setExcluded(j.excluded ?? 0);
                setLimit(j.limit ?? 10);
                setShownPage(j.page ?? 1); // the server clamps pages past the end
                setLoading(false);
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                toast.error("Failed to load scrape runs");
                setLoading(false);
            });
        return () => controller.abort();
    }, [days, source, page, attempt]);

    const totalPages = Math.max(1, Math.ceil(total / limit));
    const goTo = (next: number) => { setLoading(true); setPage(next); setAttempt((n) => n + 1); };
    const { sourceIds, all, sel, daily, board } = stats;

    const histAll = HIST_KEYS.map((_, i) => pct(all.hist[i], all.saved));
    const histSel = HIST_KEYS.map((_, i) => pct(sel.hist[i], sel.saved));
    const rules = Object.entries(sel.rules).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value }));

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
                <div className="flex rounded-lg border border-[var(--border)] overflow-hidden text-sm">
                    {DAY_OPTIONS.map((d) => (
                        <button
                            key={d}
                            onClick={() => { if (d === days) return; setLoading(true); setPage(1); setDays(d); }}
                            className={`px-3 py-1.5 ${days === d ? "bg-[var(--primary-bg)] text-[var(--primary)] font-medium" : "text-[var(--text-2)]"}`}
                        >
                            {d}d
                        </button>
                    ))}
                </div>
                <select
                    value={source}
                    onChange={(e) => { setLoading(true); setPage(1); setSource(e.target.value); }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm"
                >
                    <option value="all">All sources</option>
                    {sourceIds.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                {loading && <Loader2 className="h-4 w-4 animate-spin text-[var(--text-3)]" />}
            </div>

            {excluded > 0 && (
                <p className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--text-2)]">
                    These numbers don&apos;t count the first {excluded} {excluded === 1 ? "scrape" : "scrapes"}, recorded
                    before duplicate and invalid listings were counted only once. Repeat sightings now appear as
                    &quot;Already seen&quot;.
                </p>
            )}

            {/* Overview */}
            <section className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                    <Stat label="Runs" value={counted} sub={`last ${days} days`} />
                    <Stat label="Scraped" value={sel.scraped} />
                    <Stat label="Saved to staging" value={sel.saved} sub={`${pct(sel.saved, sel.scraped)}% of scraped`} color={COLORS.green} />
                    <Stat label="Duplicates" value={sel.duplicate} sub={`${pct(sel.duplicate, sel.scraped)}% of scraped`} />
                    <Stat label="Already seen" value={sel.seen} sub={`${pct(sel.seen, sel.scraped)}% of scraped`} />
                    <Stat label="Flagged (review + block)" value={sel.flagged} sub={`${pct(sel.flagged, sel.saved)}% of saved`} color={COLORS.amber} />
                    <Stat label="Auto-blocked" value={sel.blocked} sub={`${pct(sel.blocked, sel.saved)}% of saved`} color={COLORS.red} />
                </div>

                <div className="grid lg:grid-cols-2 gap-4">
                    <Card title={source === "all" ? "Scam score distribution (% of saved)" : `Scam score: ${source} vs all (% of saved)`}>
                        <GroupedBars
                            unit="%"
                            labels={HIST_KEYS}
                            series={source === "all"
                                ? [{ name: "All sources", color: COLORS.blue, values: histAll }]
                                : [
                                    { name: "All sources", color: COLORS.gray, values: histAll },
                                    { name: source, color: COLORS.blue, values: histSel },
                                ]}
                        />
                    </Card>
                    <Card title="Outcome of scraped listings">
                        <StackBar
                            parts={[
                                { label: "Auto-approved", value: sel.approved, color: COLORS.green },
                                { label: "Pending review", value: sel.pending, color: COLORS.amber },
                                { label: "Auto-rejected", value: sel.blocked, color: COLORS.red },
                                { label: "Duplicates", value: sel.duplicate, color: COLORS.gray },
                                { label: "Invalid", value: sel.rejected, color: COLORS.purple },
                                { label: "Errors", value: sel.errors, color: COLORS.slate },
                                { label: "Already seen", value: sel.seen, color: SEEN_COLOR },
                            ]}
                        />
                        <h3 className="text-xs font-semibold font-mono uppercase tracking-[0.07em] text-[var(--text-3)] mt-5 mb-3">Top triggered rules</h3>
                        <HBars rows={rules} color={COLORS.amber} />
                    </Card>
                    <Card title="Per day">
                        <GroupedBars
                            labels={daily.map((d) => d.day)}
                            series={[
                                { name: "Scraped", color: COLORS.gray, values: daily.map((d) => d.scraped) },
                                { name: "Saved", color: COLORS.green, values: daily.map((d) => d.saved) },
                                { name: "Flagged", color: COLORS.red, values: daily.map((d) => d.flagged) },
                            ]}
                        />
                    </Card>
                    <Card title="Source comparison">
                        <div className="space-y-4">
                            <div>
                                <div className="text-xs text-[var(--text-3)] mb-1.5">Flag rate (share of saved needing review or blocked)</div>
                                <HBars unit="%" max={100} color={COLORS.red} rows={board.map((b) => ({ label: b.id, value: b.flagRate }))} />
                            </div>
                            <div>
                                <div className="text-xs text-[var(--text-3)] mb-1.5">Failed or empty runs (hard to scrape)</div>
                                <HBars unit="%" max={100} color={COLORS.purple} rows={board.map((b) => ({ label: b.id, value: b.failRate }))} />
                            </div>
                            <div>
                                <div className="text-xs text-[var(--text-3)] mb-1.5">Duplicate rate</div>
                                <HBars unit="%" max={100} color={COLORS.gray} rows={board.map((b) => ({ label: b.id, value: b.dupeRate }))} />
                            </div>
                        </div>
                    </Card>
                </div>
            </section>

            {/* Run list */}
            <section>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                    <h2 className="text-sm font-semibold text-[var(--heading)]">
                        Scrape runs <span className="font-normal text-[var(--text-3)]">({total} total)</span>
                    </h2>
                    {total > 0 && (
                        <span className="text-xs text-[var(--text-3)] tabular-nums">
                            Showing {(shownPage - 1) * limit + 1}–{Math.min(shownPage * limit, total)} of {total}
                        </span>
                    )}
                </div>
                <div className="flex flex-col gap-3">
                    {!loading && runs.length === 0 && <p className="text-sm text-[var(--text-3)]">No runs in this period.</p>}
                    {runs.map((run) => (
                        <RunCard
                            key={run._id}
                            run={run}
                            sources={source === "all" ? run.sources : run.sources.filter((s) => s.id === source)}
                            href={`/moderator/${username}/scrapes/${runId(run)}`}
                        />
                    ))}
                </div>
                {totalPages > 1 && (
                    <div className="flex items-center justify-between pt-3">
                        <Button variant="secondary" size="sm" disabled={loading || shownPage <= 1} onClick={() => goTo(shownPage - 1)}>
                            Prev
                        </Button>
                        <span className="text-xs text-[var(--text-2)]">Page {shownPage} of {totalPages}</span>
                        <Button variant="secondary" size="sm" disabled={loading || shownPage >= totalPages} onClick={() => goTo(shownPage + 1)}>
                            Next
                        </Button>
                    </div>
                )}
            </section>
        </div>
    );
}

function Num({ label, value, color }: { label: string; value: number | string; color?: string }) {
    return (
        <div className="min-w-[56px]">
            <div className="text-lg font-semibold leading-tight tabular-nums" style={{ color }}>{value}</div>
            <div className="text-[11px] text-[var(--text-3)]">{label}</div>
        </div>
    );
}

function RunCard({ run, sources, href }: { run: ScrapeRun; sources: ScrapeSource[]; href: string }) {
    const a = aggregate(sources);
    const counted = isCounted(run);
    return (
        <Link
            href={href}
            className="flex items-center gap-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-4 hover:border-[var(--primary)] transition-colors"
        >
            <div className="w-44 shrink-0">
                <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: statusColor(run.status) }} />
                    <span className="text-sm font-semibold capitalize">{run.status}</span>
                    {run.trigger === "checkpoint" && (
                        <span className="text-[10px] rounded bg-[var(--surface-3)] px-1.5 py-0.5">checkpoint</span>
                    )}
                </div>
                <div className="text-xs text-[var(--text-2)] mt-1">{new Date(run.startedAt).toLocaleString()}</div>
                <div className="text-xs text-[var(--text-3)]">took {fmtDuration(run.durationSeconds)}</div>
            </div>

            <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                    {sources.map((s) => (
                        <span key={s.id} className="inline-flex items-center gap-1 text-[11px] rounded-full border border-[var(--border)] px-2 py-0.5">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: healthColor(sourceHealth(s)) }} />
                            {s.id}
                        </span>
                    ))}
                </div>
                {counted ? (
                    <StackBar
                        thin
                        parts={[
                            { label: "approved", value: a.approved, color: COLORS.green },
                            { label: "pending", value: a.pending, color: COLORS.amber },
                            { label: "rejected", value: a.blocked, color: COLORS.red },
                        ]}
                    />
                ) : (
                    <p className="text-xs text-[var(--text-3)]">Figures reset: recorded before the counting fix.</p>
                )}
                {run.error && (
                    <p className="text-xs text-red-600 flex items-center gap-1 truncate">
                        <AlertTriangle className="h-3 w-3 shrink-0" />{run.error}
                    </p>
                )}
            </div>

            {counted && (
                <div className="hidden md:flex gap-4 shrink-0">
                    <Num label="scraped" value={a.scraped} />
                    <Num label="saved" value={a.saved} color={COLORS.green} />
                    <Num label="dupes" value={a.duplicate} />
                    <Num label="seen" value={a.seen} />
                    <Num label="flagged" value={a.flagged} color={COLORS.amber} />
                    <Num label="failed src" value={a.failedSources} color={a.failedSources ? COLORS.red : undefined} />
                </div>
            )}
            <ChevronRight className="h-4 w-4 text-[var(--text-3)] shrink-0" />
        </Link>
    );
}
