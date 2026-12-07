import { useSyncExternalStore } from "react";

/**
 * Report counts learned in this browser session, keyed by internship id. The feed is loaded once, so after a student
 * reports a listing the card would keep showing the old count until a reload; this lets every card and pop-up
 * show the new count at once. A student's report can only raise a count, so the larger of the two numbers is used,
 * and a feed that already carries a higher count (other students reporting) is never hidden.
 */
const counts = new Map<string, number>();
const listeners = new Set<() => void>();

export function setReportCount(id: string, count: number): void {
    if (!Number.isFinite(count) || count < 0 || counts.get(id) === count) return;
    counts.set(id, count);
    listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => { listeners.delete(l); };
};

/** The count to show: what the loaded listing says, or the newer number from this session, whichever is larger. */
export function useReportCount(id: string, loaded: number | undefined): number {
    const session = useSyncExternalStore(subscribe, () => counts.get(id) ?? 0, () => 0);
    return Math.max(loaded ?? 0, session);
}
