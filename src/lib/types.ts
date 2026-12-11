export type BusinessHours = Record<string, string>;

export interface BusinessServiceItem {
  name: string;
  description?: string;
  price?: string;
}

export interface BusinessProfile {
  id: string;
  slug: string;
  name: string;
  primaryCategory: string;
  secondaryCategories: string[];
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  serviceArea: string;
  phone: string;
  website: string;
  description: string;
  hours: BusinessHours;
  attributes: string[];
  services: BusinessServiceItem[];
  targetKeywords: string[];
  photosCount: number;
  postsCount: number;
  qnaCount: number;
  averageRating: number;
  reviewCount: number;
  isVerified: boolean;
  mapsUrl: string;
  placeId: string;
  /** Google Business Profile resource, `locations/{id}`. Not a Places place id. */
  gbpLocationName: string;
  gbpConnected: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AuditSeverity = "critical" | "high" | "medium" | "low";

export type AuditPillarId =
  | "identity"
  | "relevance"
  | "nap_schema"
  | "reputation"
  | "engagement"
  | "local_pack";

export interface PillarScore {
  id: AuditPillarId;
  label: string;
  score: number;
  maxScore: number;
  passedChecks: number;
  totalChecks: number;
  summary: string;
}

export interface AuditIssue {
  id: string;
  pillar: AuditPillarId;
  severity: AuditSeverity;
  title: string;
  detail: string;
  impact: string;
  recommendation: string;
  pointsLost: number;
  status: "missing" | "partial" | "passed";
}

export interface KeywordOpportunity {
  keyword: string;
  intent: "transactional" | "local_pack" | "service" | "near_me";
  presentInProfile: boolean;
  estimatedMonthlyDemand: "Not connected" | "Core Focus" | "Supporting";
  recommendedPlacement: string;
}

export interface CompetitorBenchmark {
  name: string;
  rating: number;
  reviews: number;
  categoriesCount: number;
  photosCount: number;
  postsLast30d: number;
  estimatedPackRank: number;
  source?: "places_api" | "illustrative";
}

export interface RoadmapStep {
  id: string;
  week: "Week 1" | "Week 2" | "Week 3" | "Week 4";
  title: string;
  category: "Profile Fix" | "Reviews" | "Citations" | "Content & Media" | "On-Site SEO";
  effort: "15m" | "30m" | "1h" | "Ongoing";
  impact: "High" | "Medium";
  actionDetail: string;
  completed?: boolean;
}

export interface AuditReport {
  id: string;
  businessId: string;
  overallScore: number;
  grade: "A" | "B" | "C" | "D" | "F";
  engineMode: "live_llm" | "expert_rubric";
  engineLabel: string;
  executiveSummary: string;
  pillarScores: PillarScore[];
  issues: AuditIssue[];
  missingPointsCount: number;
  keywordOpportunities: KeywordOpportunity[];
  competitorBenchmarks: CompetitorBenchmark[];
  roadmap: RoadmapStep[];
  createdAt: string;
}

export type FixStatus = "pending" | "approved" | "applied" | "dismissed";

export type FixFieldName =
  | "description"
  | "secondaryCategories"
  | "services"
  | "attributes"
  | "website"
  | "schema"
  | "hours"
  | "qna";

export interface AgentFix {
  id: string;
  businessId: string;
  auditId: string;
  agentName: string;
  fieldName: FixFieldName;
  title: string;
  priority: AuditSeverity;
  estimatedScoreLift: number;
  currentValue: string;
  proposedValue: string;
  rationale: string;
  status: FixStatus;
  createdAt: string;
}

export type ReplyTone = "warm_local" | "professional_concise" | "service_recovery";
export type ReplyStatus = "unanswered" | "drafted" | "published";

export interface BusinessReview {
  id: string;
  businessId: string;
  authorName: string;
  rating: number;
  comment: string;
  reviewDate: string;
  sentiment: "positive" | "neutral" | "negative";
  replyText: string;
  draftReplyText: string;
  replyTone: ReplyTone;
  replyStatus: ReplyStatus;
  keywordsUsed: string[];
}

export type GbpPostType = "update" | "offer" | "event";
export type GbpPostStatus = "draft" | "scheduled" | "published";

export interface GbpPost {
  id: string;
  businessId: string;
  postType: GbpPostType;
  title: string;
  body: string;
  ctaType: "BOOK" | "CALL" | "LEARN_MORE" | "ORDER";
  ctaUrl: string;
  targetKeyword: string;
  status: GbpPostStatus;
  scheduledFor: string;
  createdAt: string;
}

export interface QnaItem {
  id: string;
  businessId: string;
  question: string;
  answer: string;
  targetKeyword: string;
  status: "draft" | "approved" | "published";
  createdAt: string;
}

export interface ActivityLogEntry {
  id: string;
  businessId: string;
  actor: "agent" | "operator" | "gbp_sync" | "client";
  actionType: string;
  summary: string;
  detail: string;
  createdAt: string;
}

export interface GbpConnectionInfo {
  businessId: string;
  connected: boolean;
  accountName: string;
  locationName: string;
  connectedEmail: string;
  expiresAt: string;
  hasRefreshToken: boolean;
  updatedAt: string;
}

export type DailyTaskType =
  | "unanswered_reviews"
  | "post_freshness"
  | "profile_fix"
  | "photo_cadence"
  | "verification_pending";

export interface DailyTask {
  id: string;
  businessId: string;
  businessName?: string;
  taskType: DailyTaskType;
  title: string;
  detail: string;
  priority: AuditSeverity;
  status: "open" | "completed" | "dismissed";
  dueDate: string;
  createdAt: string;
}

export interface KpiSnapshot {
  id: string;
  businessId: string;
  periodStart: string;
  periodEnd: string;
  calls: number;
  websiteClicks: number;
  directionRequests: number;
  searchImpressions: number;
  mapsImpressions: number;
  source: "gbp_performance_api" | "manual";
  createdAt: string;
}

export interface ApprovalTokenInfo {
  token: string;
  businessId: string;
  label: string;
  expiresAt: string;
  createdAt: string;
}

export interface GeoGridCell {
  row: number;
  col: number;
  lat: number;
  lng: number;
  rank: number | null;
  topCompetitor: string;
}

export interface RankScanResult {
  id: string;
  businessId: string;
  keyword: string;
  gridSize: number;
  radiusKm: number;
  avgRank: number | null;
  cells: GeoGridCell[];
  source: "places_api" | "not_configured";
  createdAt: string;
}

export interface BusinessWorkspace {
  business: BusinessProfile;
  latestAudit: AuditReport | null;
  fixes: AgentFix[];
  reviews: BusinessReview[];
  posts: GbpPost[];
  qna: QnaItem[];
  activities: ActivityLogEntry[];
  connection: GbpConnectionInfo | null;
  dailyTasks: DailyTask[];
  kpiSnapshots: KpiSnapshot[];
  rankScans: RankScanResult[];
  approvalTokens: ApprovalTokenInfo[];
}

export interface IntegrationConfigStatus {
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  googlePlacesConfigured: boolean;
  gbpOAuthConfigured: boolean;
  googleOAuthClientConfigured: boolean;
  authGuardEnabled: boolean;
  activeAiEngine: string;
}
