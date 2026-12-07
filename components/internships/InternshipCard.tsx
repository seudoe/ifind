"use client";

import { useState } from "react";
import {
  MapPin, Clock, Bookmark, BookmarkCheck,
  Wifi, Sparkles,
} from "lucide-react";
import { Badge }   from "@/components/ui/Badge";
import { ApplyButton } from "@/components/internships/ApplyButton";
import { CompanyLogo } from "@/components/internships/CompanyLogo";
import { StipendBadge } from "@/components/internships/StipendBadge";
import { useReportCount } from "@/lib/scamReportCounts";
import { sourceLabel } from "@/lib/constants";
import { formatAddresses } from "@/lib/address";
import { cn, deadlineState, formatDuration, formatDate, getInternshipId } from "@/lib/utils";
import { toast }   from "sonner";
import { track }   from "@/lib/analytics/track";
import type { Internship } from "@/types";

interface Props {
  internship:      Internship;
  view?:           "grid" | "list";
  isSaved?:        boolean;
  isApplied?:      boolean;
  isRecommended?:  boolean;
  onClick?:        () => void;
  onSave?:         (id: string) => void;
  onApply?:        (id: string) => void;
}

export function InternshipCard({
  internship,
  view = "grid",
  isSaved = false,
  isApplied = false,
  isRecommended = false,
  onClick,
  onSave,
  onApply,
}: Props) {
  const [saved,    setSaved]    = useState(isSaved);
  const internshipId = getInternshipId(internship);
  const reportCount = useReportCount(internshipId, internship.reports?.count);

  const location = internship.isRemote
    ? "Work from Home"
    : formatAddresses(internship.address, ["city", "state"]) || formatAddresses(internship.address, ["country"]) || "India";

  const { passed: deadlinePassed, soon: deadlineSoon } = deadlineState(internship.deadlineDate);

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !saved;
    setSaved(next);
    try {
      const res = await fetch(`/api/internships/${internshipId}/save`, {
        method: next ? "POST" : "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error();
      if (next) track("save_internship", { internship_id: internshipId });
      onSave?.(internshipId);
      toast.success(next ? "Saved" : "Removed from saved");
    } catch {
      setSaved(!next);
      toast.error("Failed to save");
    }
  };

  if (view === "list") {
    return (
      <div
        onClick={onClick}
        className="plasma-card flex items-center gap-4 p-4 cursor-pointer hover:-translate-y-px group"
      >
        {/* Logo */}
        <div className="h-11 w-11 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center text-base font-bold text-[var(--text-2)] shrink-0 group-hover:border-[var(--primary)] transition-colors">
          <CompanyLogo internship={internship} />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--heading)] group-hover:text-[var(--primary)] transition-colors line-clamp-1">
                {internship.name}
              </h3>
              <p className="text-xs text-[var(--text-3)]">{internship.company} · via {sourceLabel(internship.source)}</p>
            </div>
            {isRecommended && (
              <Badge variant="default" className="shrink-0 gap-1 text-[10px]">
                <Sparkles className="h-2.5 w-2.5" /> AI Pick
              </Badge>
            )}
            {reportCount > 0 && (
              <Badge variant="warning" className="gap-1 text-[10px]" >⚠ {reportCount} scam {reportCount === 1 ? "report" : "reports"}</Badge>
            )}
          </div>
          <div className="flex flex-wrap gap-3 mt-1.5 text-[11px] text-[var(--text-2)]">
            <span className="flex items-center gap-1">
              {internship.isRemote ? <Wifi className="h-3 w-3 text-green-500" /> : <MapPin className="h-3 w-3" />}
              {location}
            </span>
            <StipendBadge stipend={internship.stipend} />
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatDuration(internship.duration)}</span>
          </div>
        </div>

        {/* Skills */}
        <div className="hidden lg:flex flex-wrap gap-1 max-w-[180px]">
          {internship.skills.slice(0, 3).map((s) => (
            <Badge key={s} variant="secondary" className="text-[10px]">{s}</Badge>
          ))}
        </div>

        {/* Deadline */}
        {internship.deadlineDate && (
          <div className="hidden md:block text-[11px] text-right shrink-0">
            <span className={cn(deadlinePassed || deadlineSoon ? "text-red-500 font-medium" : "text-[var(--text-3)]")}>
              {deadlinePassed ? `Deadline passed ${formatDate(internship.deadlineDate)}` : `${deadlineSoon ? "⚡ " : ""}Closes ${formatDate(internship.deadlineDate)}`}
            </span>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleSave}
            className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-3)] hover:text-[var(--primary)] hover:bg-[var(--primary-bg)] transition-colors"
          >
            {saved ? <BookmarkCheck className="h-4 w-4 text-[var(--primary)]" /> : <Bookmark className="h-4 w-4" />}
          </button>
          <ApplyButton internship={internship} isApplied={isApplied} onApplied={(id) => onApply?.(id)} />
        </div>
      </div>
    );
  }

  // Grid view
  return (
    <div
      onClick={onClick}
      className="plasma-card flex flex-col cursor-pointer group hover:-translate-y-0.5"
    >
      <div className="p-4 flex-1 flex flex-col gap-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="h-10 w-10 rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center text-sm font-bold text-[var(--text-2)] shrink-0 group-hover:border-[var(--primary)] transition-colors">
              <CompanyLogo internship={internship} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[var(--heading)] group-hover:text-[var(--primary)] transition-colors line-clamp-2 leading-snug">
                {internship.name}
              </h3>
              <p className="text-xs text-[var(--text-3)] mt-0.5">{internship.company} · via {sourceLabel(internship.source)}</p>
            </div>
          </div>
          <button
            onClick={handleSave}
            className="p-1 rounded text-[var(--text-3)] hover:text-[var(--primary)] hover:bg-[var(--primary-bg)] transition-colors shrink-0"
          >
            {saved ? <BookmarkCheck className="h-3.5 w-3.5 text-[var(--primary)]" /> : <Bookmark className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Badges */}
        <div className="flex flex-wrap gap-1.5">
          {internship.isRemote && (
            <Badge variant="success" className="gap-1 text-[10px]"><Wifi className="h-2.5 w-2.5" />Remote</Badge>
          )}
          {isRecommended && (
            <Badge variant="default" className="gap-1 text-[10px]"><Sparkles className="h-2.5 w-2.5" />AI Pick</Badge>
          )}
          {reportCount > 0 && (
            <Badge variant="warning" className="gap-1 text-[10px]" >⚠ {reportCount} scam {reportCount === 1 ? "report" : "reports"}</Badge>
          )}
          {deadlinePassed ? (
            <Badge variant="danger" className="text-[10px]">Deadline passed</Badge>
          ) : deadlineSoon && (
            <Badge variant="warning" className="text-[10px]">⚡ Closing soon</Badge>
          )}
        </div>

        {/* Meta */}
        <div className="space-y-1 text-[11px] text-[var(--text-2)]">
          <div className="flex items-center gap-1.5">
            {internship.isRemote ? <Wifi className="h-3 w-3 text-green-500 shrink-0" /> : <MapPin className="h-3 w-3 shrink-0" />}
            <span className="truncate">{location}</span>
          </div>
          <StipendBadge stipend={internship.stipend} />
          <div className="flex items-center gap-1.5">
            <Clock className="h-3 w-3 shrink-0" />
            <span>{formatDuration(internship.duration)}</span>
          </div>
        </div>

        {/* Skills */}
        <div className="flex flex-wrap gap-1">
          {internship.skills.slice(0, 3).map((s) => (
            <Badge key={s} variant="secondary" className="text-[10px]">{s}</Badge>
          ))}
          {internship.skills.length > 3 && (
            <Badge variant="outline" className="text-[10px]">+{internship.skills.length - 3}</Badge>
          )}
        </div>

        {internship.deadlineDate && (
          <p className={cn("text-[11px] mt-auto", deadlinePassed || deadlineSoon ? "text-red-500 font-medium" : "text-[var(--text-3)]")}>
            {deadlinePassed ? "Deadline passed" : "Deadline"}: {formatDate(internship.deadlineDate)}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="px-4 pb-4 border-t border-[var(--border)] pt-3">
        <ApplyButton internship={internship} isApplied={isApplied} onApplied={(id) => onApply?.(id)} className="w-full" />
      </div>
    </div>
  );
}
