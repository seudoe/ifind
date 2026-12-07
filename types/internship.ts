/** Where an internship came from: a scraper, or "ifind" (posted by an employer on our platform). */
export const INTERNSHIP_SOURCES = ["github", "internshala", "indeed", "naukri", "unstop", "freshersworld", "letsintern", "telegram", "web", "ifind"] as const;
export type InternshipSource = (typeof INTERNSHIP_SOURCES)[number];
/** Stored values: the sources above plus the pre-migration "web_scraping" (see internScraper/backfill_source.py). */
export type StoredInternshipSource = InternshipSource | "web_scraping";

export interface Stipend {
  type: "paid" | "unpaid" | "performance-based";
  amount?: number | null;
  currency?: string | null;
  period?: "monthly" | "weekly" | "lump-sum" | null;
}

export interface Duration {
  value: number;
  unit: "weeks" | "months";
}

export interface ExperienceRequired {
  min?: number | null;
  max?: number | null;
  unit: "months" | "years";
}

export interface LinkVerification {
  reachable: boolean | null;
  statusCode?: number | null;
  redirectedTo?: string | null;
  isScamSuspected: boolean | null;
  isExpired: boolean | null;
  scamSignals: string[];
  checkedAt?: string | null;
  nextCheckAt?: string | null;
}

export interface RiskBreakdown {
  textRisk?: number | null;
  companyRisk?: number | null;
  urlRisk?: number | null;
  stipendRisk?: number | null;
  anomalyScore?: number | null;
}

export interface ScamDetails {
  score: number;
  decision: "clear" | "review" | "block";
  confidence: number;
  explanationSummary: string;
  scamFlags: string[];
  evaluatedAt?: string | null;
  riskBreakdown?: RiskBreakdown | null;
}

export interface Moderation {
  status: "auto_approved" | "pending_review" | "auto_rejected" | "manually_approved" | "manually_rejected";
  score: number | null;
  flags: string[];
  source: "web_scraping" | "api" | "user_contributed" | "email_parsing" | "rss" | "community_bot" | "manual" | "employer";
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  scamDetails?: ScamDetails | null;
}

export interface Address {
  city?: string | null;
  state?: string | null;
  country?: string | null;
}

export interface Internship {
  _id: string;
  name: string;
  company: string;
  applyLink: string;
  datePublished: string;
  deadlineDate?: string | null;
  /** One entry per location the internship is offered at. */
  address: Address[];
  isRemote: boolean;
  stipend: Stipend;
  duration: Duration;
  skills: string[];
  degree?: string[] | null;
  field?: string[] | null;
  experienceRequired: ExperienceRequired | null;
  openings?: number | null;
  summary: string;
  responsibilities?: string[] | null;
  perks?: string[] | null;
  tags?: string[] | null;
  source: StoredInternshipSource;
  /** Only on source "ifind" posts (student feed): lets the apply flow run without another fetch. */
  companyId?: string;
  companyLogo?: string | null;
  requireResume?: boolean;
  requireCoverLetter?: boolean;
  screeningQuestions?: { _id: string; question: string; type: "text" | "yes_no" | "single_choice" | "multi_choice" | "number"; options: string[]; required: boolean }[];
  isActive: boolean;
  fingerprint?: string | null;
  linkVerification?: LinkVerification;
  moderation?: Moderation;
  /** Student scam reports; only `count` reaches students (the ids stay on the server). Absent when nobody reported it. */
  reports?: { count: number };
  createdAt: string;
  updatedAt: string;
}

export interface InternshipFilters {
  stipendType: "any" | "paid" | "unpaid" | "performance-based";
  stipendMin: number;
  stipendMax: number;
  locations: string[];
  workFromHome: boolean;
  durationMin: number;
  durationMax: number;
  skills: string[];
  companies: string[];
  perks: string[];
  sources: string[];
  sortBy: "latest" | "deadline" | "stipend";
}
