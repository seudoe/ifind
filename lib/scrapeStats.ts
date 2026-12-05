import type { ScrapeRun, ScrapeSource } from "@/types/scrape";

export const HIST_KEYS = Array.from({ length: 10 }, (_, i) => `${i * 10}-${i * 10 + 10}`);

export interface Agg {
    scraped: number;
    saved: number;
    duplicate: number;
    rejected: number;
    errors: number;
    seen: number;
    approved: number;
    pending: number;
    blocked: number;
    flagged: number; // pending + blocked
    hist: number[];
    rules: Record<string, number>;
    seconds: number;
    failedSources: number;
    sources: number;
}

const n = (v: number | undefined | null) => v ?? 0;

/**
 * Runs recorded before duplicate and invalid listings were counted once (internScraper's `counting` 2) counted the
 * same ones again every run. Their figures can't be recalculated, so they are left out and not shown.
 */
export const COUNTING_VERSION = 2;
export const isCounted = (run: { counting?: number }) => (run.counting ?? 0) >= COUNTING_VERSION;

export function aggregate(sources: ScrapeSource[]): Agg {
    const a: Agg = {
        scraped: 0, saved: 0, duplicate: 0, rejected: 0, errors: 0, seen: 0,
        approved: 0, pending: 0, blocked: 0, flagged: 0,
        hist: new Array(10).fill(0), rules: {}, seconds: 0, failedSources: 0, sources: sources.length,
    };
    for (const s of sources) {
        a.scraped += n(s.scraped); a.saved += n(s.saved); a.duplicate += n(s.duplicate);
        a.rejected += n(s.rejected); a.errors += n(s.errors); a.seen += n(s.seen);
        a.approved += n(s.statusCounts?.auto_approved);
        a.pending += n(s.statusCounts?.pending_review);
        a.blocked += n(s.statusCounts?.auto_rejected);
        HIST_KEYS.forEach((k, i) => (a.hist[i] += n(s.scoreHistogram?.[k])));
        for (const [r, c] of Object.entries(s.topTriggeredRules ?? {})) a.rules[r] = (a.rules[r] ?? 0) + c;
        a.seconds += n(s.scrapeSeconds) + n(s.pipelineSeconds);
        if (s.scraperError || s.pipelineError || s.detectorFailed || s.emptyResult) a.failedSources++;
    }
    a.flagged = a.pending + a.blocked;
    return a;
}

/** Everything the scrapes dashboard charts, computed over ALL runs in the period (the run list itself is paged). */
export function summarize(runs: { startedAt: string | Date; sources?: ScrapeSource[] }[], source = "all") {
    const sourceIds = [...new Set(runs.flatMap((r) => (r.sources ?? []).map((s) => s.id)))].sort();
    // Runs narrowed to the selected source (each run keeps only that source's entry)
    const view = runs
        .map((r) => ({
            day: new Date(r.startedAt).toISOString().slice(5, 10),
            at: new Date(r.startedAt).getTime(),
            sources: (r.sources ?? []).filter((s) => source === "all" || s.id === source),
        }))
        .filter((v) => v.sources.length)
        .sort((a, b) => a.at - b.at);

    const days = new Map<string, { scraped: number; saved: number; flagged: number }>();
    for (const v of view) {
        const a = aggregate(v.sources);
        const cur = days.get(v.day) ?? { scraped: 0, saved: 0, flagged: 0 };
        cur.scraped += a.scraped; cur.saved += a.saved; cur.flagged += a.flagged;
        days.set(v.day, cur);
    }

    return {
        sourceIds,
        all: aggregate(runs.flatMap((r) => r.sources ?? [])),
        sel: aggregate(view.flatMap((v) => v.sources)),
        daily: [...days.entries()].map(([day, a]) => ({ day, ...a })),
        // The scoreboard always covers every source so they can be compared with each other
        board: sourceIds.map((id) => {
            const rows = runs.flatMap((r) => (r.sources ?? []).filter((s) => s.id === id));
            const a = aggregate(rows);
            return { id, flagRate: pct(a.flagged, a.saved), dupeRate: pct(a.duplicate, a.scraped), failRate: pct(a.failedSources, rows.length) };
        }),
    };
}

export type ScrapeSummary = ReturnType<typeof summarize>;

export const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

export function fmtDuration(sec: number | null | undefined): string {
    if (sec == null) return "—";
    if (sec < 60) return `${Math.round(sec)}s`;
    const m = Math.floor(sec / 60);
    return m < 60 ? `${m}m ${Math.round(sec % 60)}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export const runId = (r: Pick<ScrapeRun, "_id" | "jobId">) => r.jobId ?? r._id;

export function sourceHealth(s: ScrapeSource): "ok" | "warn" | "fail" {
    if (s.scraperError || s.pipelineError) return "fail";
    if (s.emptyResult || s.detectorFailed) return "warn";
    return "ok";
}
