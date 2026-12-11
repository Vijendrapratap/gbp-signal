import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { decryptSecret, encryptSecret } from "./crypto";
import type {
  ActivityLogEntry,
  AgentFix,
  ApprovalTokenInfo,
  AuditReport,
  BusinessProfile,
  BusinessReview,
  BusinessWorkspace,
  DailyTask,
  FixStatus,
  GbpConnectionInfo,
  GbpPost,
  IntegrationConfigStatus,
  KpiSnapshot,
  QnaItem,
  RankScanResult,
} from "./types";

let dbInstance: DatabaseSync | null = null;
let initializedPath: string | null = null;

function resolveDbPath(): string {
  return process.env.GBP_DB_PATH || path.join(process.cwd(), "data", "gbp-signal.db");
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "business";
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS businesses (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      primary_category TEXT NOT NULL,
      secondary_categories_json TEXT NOT NULL DEFAULT '[]',
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT '',
      postal_code TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT 'US',
      service_area TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      hours_json TEXT NOT NULL DEFAULT '{}',
      attributes_json TEXT NOT NULL DEFAULT '[]',
      services_json TEXT NOT NULL DEFAULT '[]',
      target_keywords_json TEXT NOT NULL DEFAULT '[]',
      photos_count INTEGER NOT NULL DEFAULT 0,
      posts_count INTEGER NOT NULL DEFAULT 0,
      qna_count INTEGER NOT NULL DEFAULT 0,
      average_rating REAL NOT NULL DEFAULT 0,
      review_count INTEGER NOT NULL DEFAULT 0,
      is_verified INTEGER NOT NULL DEFAULT 0,
      maps_url TEXT NOT NULL DEFAULT '',
      place_id TEXT NOT NULL DEFAULT '',
      gbp_connected INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audits (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      overall_score INTEGER NOT NULL,
      grade TEXT NOT NULL,
      engine_mode TEXT NOT NULL,
      engine_label TEXT NOT NULL,
      executive_summary TEXT NOT NULL,
      pillar_scores_json TEXT NOT NULL,
      issues_json TEXT NOT NULL,
      missing_points_count INTEGER NOT NULL,
      keyword_opportunities_json TEXT NOT NULL,
      competitor_benchmarks_json TEXT NOT NULL,
      roadmap_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_fixes (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      audit_id TEXT NOT NULL,
      agent_name TEXT NOT NULL,
      field_name TEXT NOT NULL,
      title TEXT NOT NULL,
      priority TEXT NOT NULL,
      estimated_score_lift INTEGER NOT NULL DEFAULT 5,
      current_value TEXT NOT NULL,
      proposed_value TEXT NOT NULL,
      rationale TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      review_date TEXT NOT NULL,
      sentiment TEXT NOT NULL,
      reply_text TEXT NOT NULL DEFAULT '',
      draft_reply_text TEXT NOT NULL DEFAULT '',
      reply_tone TEXT NOT NULL DEFAULT 'warm_local',
      reply_status TEXT NOT NULL DEFAULT 'unanswered',
      keywords_used_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS gbp_posts (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      post_type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      cta_type TEXT NOT NULL,
      cta_url TEXT NOT NULL DEFAULT '',
      target_keyword TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      scheduled_for TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS qna_items (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      target_keyword TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      actor TEXT NOT NULL,
      action_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gbp_connections (
      business_id TEXT PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
      access_token TEXT NOT NULL DEFAULT '',
      refresh_token TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL DEFAULT '',
      account_name TEXT NOT NULL DEFAULT '',
      location_name TEXT NOT NULL DEFAULT '',
      connected_email TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_tasks (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      task_type TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'open',
      due_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kpi_snapshots (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      period_start TEXT NOT NULL,
      period_end TEXT NOT NULL,
      calls INTEGER NOT NULL DEFAULT 0,
      website_clicks INTEGER NOT NULL DEFAULT 0,
      direction_requests INTEGER NOT NULL DEFAULT 0,
      search_impressions INTEGER NOT NULL DEFAULT 0,
      maps_impressions INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS approval_tokens (
      token TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      label TEXT NOT NULL DEFAULT 'Client Approval Link',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rank_scans (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      keyword TEXT NOT NULL,
      grid_size INTEGER NOT NULL DEFAULT 3,
      radius_km REAL NOT NULL DEFAULT 3,
      avg_rank REAL,
      cells_json TEXT NOT NULL DEFAULT '[]',
      source TEXT NOT NULL DEFAULT 'not_configured',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audits_business ON audits(business_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_fixes_business ON agent_fixes(business_id, status);
    CREATE INDEX IF NOT EXISTS idx_reviews_business ON reviews(business_id, review_date DESC);
    CREATE INDEX IF NOT EXISTS idx_posts_business ON gbp_posts(business_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_qna_business ON qna_items(business_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_activity_business ON activity_logs(business_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_tasks_business ON daily_tasks(business_id, status);
    CREATE INDEX IF NOT EXISTS idx_kpi_business ON kpi_snapshots(business_id, period_end DESC);
    CREATE INDEX IF NOT EXISTS idx_rank_business ON rank_scans(business_id, created_at DESC);
  `);

  const columns = db.prepare("PRAGMA table_info(businesses)").all() as { name: string }[];
  if (!columns.some((column) => column.name === "gbp_location_name")) {
    db.exec("ALTER TABLE businesses ADD COLUMN gbp_location_name TEXT NOT NULL DEFAULT ''");
  }
}

export function getDb(): DatabaseSync {
  const targetPath = resolveDbPath();
  if (dbInstance && initializedPath === targetPath) {
    return dbInstance;
  }
  if (dbInstance) {
    dbInstance.close();
  }
  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const db = new DatabaseSync(targetPath);
  initSchema(db);
  dbInstance = db;
  initializedPath = targetPath;
  return db;
}

export function resetDbForTests(): void {
  if (dbInstance) {
    dbInstance.close();
  }
  dbInstance = null;
  initializedPath = null;
}

function safeJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowToBusiness(row: Record<string, unknown>): BusinessProfile {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    primaryCategory: String(row.primary_category),
    secondaryCategories: safeJson(row.secondary_categories_json, []),
    address: String(row.address ?? ""),
    city: String(row.city ?? ""),
    state: String(row.state ?? ""),
    postalCode: String(row.postal_code ?? ""),
    country: String(row.country ?? "US"),
    serviceArea: String(row.service_area ?? ""),
    phone: String(row.phone ?? ""),
    website: String(row.website ?? ""),
    description: String(row.description ?? ""),
    hours: safeJson(row.hours_json, {}),
    attributes: safeJson(row.attributes_json, []),
    services: safeJson(row.services_json, []),
    targetKeywords: safeJson(row.target_keywords_json, []),
    photosCount: Number(row.photos_count ?? 0),
    postsCount: Number(row.posts_count ?? 0),
    qnaCount: Number(row.qna_count ?? 0),
    averageRating: Number(row.average_rating ?? 0),
    reviewCount: Number(row.review_count ?? 0),
    isVerified: Boolean(row.is_verified),
    mapsUrl: String(row.maps_url ?? ""),
    placeId: String(row.place_id ?? ""),
    gbpLocationName: String(row.gbp_location_name ?? ""),
    gbpConnected: Boolean(row.gbp_connected),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function rowToAudit(row: Record<string, unknown>): AuditReport {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    overallScore: Number(row.overall_score),
    grade: String(row.grade) as AuditReport["grade"],
    engineMode: String(row.engine_mode) as AuditReport["engineMode"],
    engineLabel: String(row.engine_label),
    executiveSummary: String(row.executive_summary),
    pillarScores: safeJson(row.pillar_scores_json, []),
    issues: safeJson(row.issues_json, []),
    missingPointsCount: Number(row.missing_points_count),
    keywordOpportunities: safeJson(row.keyword_opportunities_json, []),
    competitorBenchmarks: safeJson(row.competitor_benchmarks_json, []),
    roadmap: safeJson(row.roadmap_json, []),
    createdAt: String(row.created_at),
  };
}

function rowToFix(row: Record<string, unknown>): AgentFix {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    auditId: String(row.audit_id),
    agentName: String(row.agent_name),
    fieldName: String(row.field_name) as AgentFix["fieldName"],
    title: String(row.title),
    priority: String(row.priority) as AgentFix["priority"],
    estimatedScoreLift: Number(row.estimated_score_lift),
    currentValue: String(row.current_value),
    proposedValue: String(row.proposed_value),
    rationale: String(row.rationale),
    status: String(row.status) as FixStatus,
    createdAt: String(row.created_at),
  };
}

function rowToReview(row: Record<string, unknown>): BusinessReview {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    authorName: String(row.author_name),
    rating: Number(row.rating),
    comment: String(row.comment),
    reviewDate: String(row.review_date),
    sentiment: String(row.sentiment) as BusinessReview["sentiment"],
    replyText: String(row.reply_text ?? ""),
    draftReplyText: String(row.draft_reply_text ?? ""),
    replyTone: String(row.reply_tone ?? "warm_local") as BusinessReview["replyTone"],
    replyStatus: String(row.reply_status ?? "unanswered") as BusinessReview["replyStatus"],
    keywordsUsed: safeJson(row.keywords_used_json, []),
  };
}

function rowToPost(row: Record<string, unknown>): GbpPost {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    postType: String(row.post_type) as GbpPost["postType"],
    title: String(row.title),
    body: String(row.body),
    ctaType: String(row.cta_type) as GbpPost["ctaType"],
    ctaUrl: String(row.cta_url ?? ""),
    targetKeyword: String(row.target_keyword ?? ""),
    status: String(row.status) as GbpPost["status"],
    scheduledFor: String(row.scheduled_for),
    createdAt: String(row.created_at),
  };
}

function rowToQna(row: Record<string, unknown>): QnaItem {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    question: String(row.question),
    answer: String(row.answer),
    targetKeyword: String(row.target_keyword ?? ""),
    status: String(row.status) as QnaItem["status"],
    createdAt: String(row.created_at),
  };
}

export type CreateBusinessInput = Omit<
  BusinessProfile,
  "id" | "slug" | "createdAt" | "updatedAt" | "gbpLocationName"
> & { slug?: string; gbpLocationName?: string };

export function listBusinesses(): BusinessProfile[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM businesses ORDER BY updated_at DESC")
    .all() as Record<string, unknown>[];
  return rows.map(rowToBusiness);
}

export function getBusinessByIdOrSlug(idOrSlug: string): BusinessProfile | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM businesses WHERE id = ? OR slug = ? LIMIT 1")
    .get(idOrSlug, idOrSlug) as Record<string, unknown> | undefined;
  return row ? rowToBusiness(row) : null;
}

function ensureUniqueSlug(baseSlug: string): string {
  const db = getDb();
  let candidate = baseSlug;
  let counter = 1;
  while (db.prepare("SELECT 1 FROM businesses WHERE slug = ?").get(candidate)) {
    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }
  return candidate;
}

export function createBusiness(input: CreateBusinessInput): BusinessProfile {
  const db = getDb();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const slug = ensureUniqueSlug(slugify(input.slug || `${input.name}-${input.city}`));

  db.prepare(
    `INSERT INTO businesses (
      id, slug, name, primary_category, secondary_categories_json,
      address, city, state, postal_code, country, service_area,
      phone, website, description, hours_json, attributes_json,
      services_json, target_keywords_json, photos_count, posts_count,
      qna_count, average_rating, review_count, is_verified, maps_url,
      place_id, gbp_connected, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    slug,
    input.name,
    input.primaryCategory,
    JSON.stringify(input.secondaryCategories ?? []),
    input.address ?? "",
    input.city ?? "",
    input.state ?? "",
    input.postalCode ?? "",
    input.country ?? "US",
    input.serviceArea ?? "",
    input.phone ?? "",
    input.website ?? "",
    input.description ?? "",
    JSON.stringify(input.hours ?? {}),
    JSON.stringify(input.attributes ?? []),
    JSON.stringify(input.services ?? []),
    JSON.stringify(input.targetKeywords ?? []),
    input.photosCount ?? 0,
    input.postsCount ?? 0,
    input.qnaCount ?? 0,
    input.averageRating ?? 0,
    input.reviewCount ?? 0,
    input.isVerified ? 1 : 0,
    input.mapsUrl ?? "",
    input.placeId ?? "",
    input.gbpConnected ? 1 : 0,
    now,
    now
  );

  return getBusinessByIdOrSlug(id)!;
}

export function updateBusiness(
  id: string,
  patch: Partial<Omit<BusinessProfile, "id" | "slug" | "createdAt" | "updatedAt">>
): BusinessProfile | null {
  const existing = getBusinessByIdOrSlug(id);
  if (!existing) return null;
  const merged = { ...existing, ...patch, gbpConnected: Boolean((patch.gbpLocationName ?? existing.gbpLocationName).trim()) };
  const now = new Date().toISOString();
  const db = getDb();

  db.prepare(
    `UPDATE businesses SET
      name = ?, primary_category = ?, secondary_categories_json = ?,
      address = ?, city = ?, state = ?, postal_code = ?, country = ?,
      service_area = ?, phone = ?, website = ?, description = ?,
      hours_json = ?, attributes_json = ?, services_json = ?,
      target_keywords_json = ?, photos_count = ?, posts_count = ?,
      qna_count = ?, average_rating = ?, review_count = ?,
      is_verified = ?, maps_url = ?, place_id = ?, gbp_location_name = ?,
      gbp_connected = ?, updated_at = ?
    WHERE id = ?`
  ).run(
    merged.name,
    merged.primaryCategory,
    JSON.stringify(merged.secondaryCategories),
    merged.address,
    merged.city,
    merged.state,
    merged.postalCode,
    merged.country,
    merged.serviceArea,
    merged.phone,
    merged.website,
    merged.description,
    JSON.stringify(merged.hours),
    JSON.stringify(merged.attributes),
    JSON.stringify(merged.services),
    JSON.stringify(merged.targetKeywords),
    merged.photosCount,
    merged.postsCount,
    merged.qnaCount,
    merged.averageRating,
    merged.reviewCount,
    merged.isVerified ? 1 : 0,
    merged.mapsUrl,
    merged.placeId,
    merged.gbpLocationName,
    merged.gbpConnected ? 1 : 0,
    now,
    existing.id
  );

  return getBusinessByIdOrSlug(existing.id);
}

export function deleteBusiness(id: string): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM businesses WHERE id = ?").run(id);
  return Number(result.changes) > 0;
}

export function saveAuditReport(report: AuditReport): AuditReport {
  const db = getDb();
  db.prepare(
    `INSERT INTO audits (
      id, business_id, overall_score, grade, engine_mode, engine_label,
      executive_summary, pillar_scores_json, issues_json,
      missing_points_count, keyword_opportunities_json,
      competitor_benchmarks_json, roadmap_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    report.id,
    report.businessId,
    report.overallScore,
    report.grade,
    report.engineMode,
    report.engineLabel,
    report.executiveSummary,
    JSON.stringify(report.pillarScores),
    JSON.stringify(report.issues),
    report.missingPointsCount,
    JSON.stringify(report.keywordOpportunities),
    JSON.stringify(report.competitorBenchmarks),
    JSON.stringify(report.roadmap),
    report.createdAt
  );
  return report;
}

export function getLatestAudit(businessId: string): AuditReport | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM audits WHERE business_id = ? ORDER BY created_at DESC LIMIT 1")
    .get(businessId) as Record<string, unknown> | undefined;
  return row ? rowToAudit(row) : null;
}

export function replaceAgentFixes(
  businessId: string,
  fixes: AgentFix[]
): AgentFix[] {
  const db = getDb();
  db.prepare("DELETE FROM agent_fixes WHERE business_id = ? AND status = 'pending'").run(
    businessId
  );
  const insert = db.prepare(
    `INSERT INTO agent_fixes (
      id, business_id, audit_id, agent_name, field_name, title,
      priority, estimated_score_lift, current_value, proposed_value,
      rationale, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const fix of fixes) {
    insert.run(
      fix.id,
      fix.businessId,
      fix.auditId,
      fix.agentName,
      fix.fieldName,
      fix.title,
      fix.priority,
      fix.estimatedScoreLift,
      fix.currentValue,
      fix.proposedValue,
      fix.rationale,
      fix.status,
      fix.createdAt
    );
  }
  return listAgentFixes(businessId);
}

export function listAgentFixes(businessId: string): AgentFix[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM agent_fixes WHERE business_id = ? ORDER BY created_at DESC")
    .all(businessId) as Record<string, unknown>[];
  return rows.map(rowToFix);
}

export function getAgentFix(fixId: string): AgentFix | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM agent_fixes WHERE id = ?")
    .get(fixId) as Record<string, unknown> | undefined;
  return row ? rowToFix(row) : null;
}

export function updateAgentFix(
  fixId: string,
  patch: Partial<Pick<AgentFix, "status" | "proposedValue">>
): AgentFix | null {
  const existing = getAgentFix(fixId);
  if (!existing) return null;
  const db = getDb();
  db.prepare("UPDATE agent_fixes SET status = ?, proposed_value = ? WHERE id = ?").run(
    patch.status ?? existing.status,
    patch.proposedValue ?? existing.proposedValue,
    fixId
  );
  return getAgentFix(fixId);
}

export function createReview(review: BusinessReview): BusinessReview {
  const db = getDb();
  db.prepare(
    `INSERT INTO reviews (
      id, business_id, author_name, rating, comment, review_date,
      sentiment, reply_text, draft_reply_text, reply_tone,
      reply_status, keywords_used_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    review.id,
    review.businessId,
    review.authorName,
    review.rating,
    review.comment,
    review.reviewDate,
    review.sentiment,
    review.replyText,
    review.draftReplyText,
    review.replyTone,
    review.replyStatus,
    JSON.stringify(review.keywordsUsed)
  );
  return review;
}

export function listReviews(businessId: string): BusinessReview[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM reviews WHERE business_id = ? ORDER BY review_date DESC")
    .all(businessId) as Record<string, unknown>[];
  return rows.map(rowToReview);
}

export function updateReview(
  reviewId: string,
  patch: Partial<
    Pick<
      BusinessReview,
      "replyText" | "draftReplyText" | "replyTone" | "replyStatus" | "keywordsUsed"
    >
  >
): BusinessReview | null {
  const db = getDb();
  const existingRow = db
    .prepare("SELECT * FROM reviews WHERE id = ?")
    .get(reviewId) as Record<string, unknown> | undefined;
  if (!existingRow) return null;
  const existing = rowToReview(existingRow);

  db.prepare(
    `UPDATE reviews SET
      reply_text = ?, draft_reply_text = ?, reply_tone = ?,
      reply_status = ?, keywords_used_json = ?
    WHERE id = ?`
  ).run(
    patch.replyText ?? existing.replyText,
    patch.draftReplyText ?? existing.draftReplyText,
    patch.replyTone ?? existing.replyTone,
    patch.replyStatus ?? existing.replyStatus,
    JSON.stringify(patch.keywordsUsed ?? existing.keywordsUsed),
    reviewId
  );

  const updated = db
    .prepare("SELECT * FROM reviews WHERE id = ?")
    .get(reviewId) as Record<string, unknown>;
  return rowToReview(updated);
}

export function createPost(post: GbpPost): GbpPost {
  const db = getDb();
  db.prepare(
    `INSERT INTO gbp_posts (
      id, business_id, post_type, title, body, cta_type, cta_url,
      target_keyword, status, scheduled_for, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    post.id,
    post.businessId,
    post.postType,
    post.title,
    post.body,
    post.ctaType,
    post.ctaUrl,
    post.targetKeyword,
    post.status,
    post.scheduledFor,
    post.createdAt
  );
  return post;
}

export function listPosts(businessId: string): GbpPost[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM gbp_posts WHERE business_id = ? ORDER BY created_at DESC")
    .all(businessId) as Record<string, unknown>[];
  return rows.map(rowToPost);
}

export function getPostById(postId: string): GbpPost | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM gbp_posts WHERE id = ?").get(postId) as
    | Record<string, unknown>
    | undefined;
  return row ? rowToPost(row) : null;
}

export function updatePost(
  postId: string,
  patch: Partial<Pick<GbpPost, "status" | "title" | "body">>
): GbpPost | null {
  const db = getDb();
  const existing = getPostById(postId);
  if (!existing) return null;
  db.prepare("UPDATE gbp_posts SET status = ?, title = ?, body = ? WHERE id = ?").run(
    patch.status ?? existing.status,
    patch.title ?? existing.title,
    patch.body ?? existing.body,
    postId
  );
  return getPostById(postId);
}

export function createQna(item: QnaItem): QnaItem {
  const db = getDb();
  db.prepare(
    `INSERT INTO qna_items (
      id, business_id, question, answer, target_keyword, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    item.id,
    item.businessId,
    item.question,
    item.answer,
    item.targetKeyword,
    item.status,
    item.createdAt
  );
  return item;
}

export function listQna(businessId: string): QnaItem[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM qna_items WHERE business_id = ? ORDER BY created_at DESC")
    .all(businessId) as Record<string, unknown>[];
  return rows.map(rowToQna);
}

export function getQnaById(qnaId: string): QnaItem | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM qna_items WHERE id = ?").get(qnaId) as
    | Record<string, unknown>
    | undefined;
  return row ? rowToQna(row) : null;
}

export function updateQna(
  qnaId: string,
  patch: Partial<Pick<QnaItem, "status" | "question" | "answer">>
): QnaItem | null {
  const db = getDb();
  const existing = getQnaById(qnaId);
  if (!existing) return null;
  db.prepare(
    "UPDATE qna_items SET status = ?, question = ?, answer = ? WHERE id = ?"
  ).run(
    patch.status ?? existing.status,
    patch.question ?? existing.question,
    patch.answer ?? existing.answer,
    qnaId
  );
  return getQnaById(qnaId);
}

export function logActivity(input: {
  businessId: string;
  actor: ActivityLogEntry["actor"];
  actionType: string;
  summary: string;
  detail?: string;
}): ActivityLogEntry {
  const db = getDb();
  const entry: ActivityLogEntry = {
    id: crypto.randomUUID(),
    businessId: input.businessId,
    actor: input.actor,
    actionType: input.actionType,
    summary: input.summary,
    detail: input.detail ?? "",
    createdAt: new Date().toISOString(),
  };
  db.prepare(
    `INSERT INTO activity_logs (
      id, business_id, actor, action_type, summary, detail, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entry.id,
    entry.businessId,
    entry.actor,
    entry.actionType,
    entry.summary,
    entry.detail,
    entry.createdAt
  );
  return entry;
}

export function listActivityLogs(
  businessId: string,
  limit = 40
): ActivityLogEntry[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM activity_logs WHERE business_id = ? ORDER BY created_at DESC LIMIT ?"
    )
    .all(businessId, limit) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    businessId: String(row.business_id),
    actor: String(row.actor) as ActivityLogEntry["actor"],
    actionType: String(row.action_type),
    summary: String(row.summary),
    detail: String(row.detail ?? ""),
    createdAt: String(row.created_at),
  }));
}

export interface FleetClientSummary {
  business: BusinessProfile;
  score: number | null;
  grade: string;
  missingPointsCount: number;
  pendingFixesCount: number;
  unansweredReviewsCount: number;
  publishedPosts30d: number;
}

export function listFleetSummaries(): FleetClientSummary[] {
  const businesses = listBusinesses();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
  return businesses.map((business) => {
    const latestAudit = getLatestAudit(business.id);
    const pendingFixesCount = listAgentFixes(business.id).filter(
      (f) => f.status === "pending"
    ).length;
    const unansweredReviewsCount = listReviews(business.id).filter(
      (r) => r.replyStatus !== "published"
    ).length;
    const publishedPosts30d = listPosts(business.id).filter(
      (p) => p.status === "published" && p.createdAt >= thirtyDaysAgo
    ).length;

    return {
      business,
      score: latestAudit?.overallScore ?? null,
      grade: latestAudit?.grade ?? "—",
      missingPointsCount: latestAudit?.missingPointsCount ?? 0,
      pendingFixesCount,
      unansweredReviewsCount,
      publishedPosts30d,
    };
  });
}

export interface RawGbpConnection {
  businessId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  accountName: string;
  locationName: string;
  connectedEmail: string;
  updatedAt: string;
}

export function getRawGbpConnection(businessId: string): RawGbpConnection | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM gbp_connections WHERE business_id = ?")
    .get(businessId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    businessId: String(row.business_id),
    accessToken: decryptSecret(String(row.access_token ?? "")),
    refreshToken: decryptSecret(String(row.refresh_token ?? "")),
    expiresAt: String(row.expires_at ?? ""),
    accountName: String(row.account_name ?? ""),
    locationName: String(row.location_name ?? ""),
    connectedEmail: String(row.connected_email ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

export function getGbpConnectionInfo(businessId: string): GbpConnectionInfo | null {
  const raw = getRawGbpConnection(businessId);
  if (!raw) return null;
  return {
    businessId: raw.businessId,
    connected: Boolean(raw.accessToken || raw.refreshToken),
    accountName: raw.accountName,
    locationName: raw.locationName,
    connectedEmail: raw.connectedEmail,
    expiresAt: raw.expiresAt,
    hasRefreshToken: Boolean(raw.refreshToken),
    updatedAt: raw.updatedAt,
  };
}

export function saveGbpConnection(input: {
  businessId: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  accountName?: string;
  locationName?: string;
  connectedEmail?: string;
}): GbpConnectionInfo {
  const db = getDb();
  const existing = getRawGbpConnection(input.businessId);
  const now = new Date().toISOString();
  const nextRefresh = input.refreshToken ?? existing?.refreshToken ?? "";
  const nextAccount = input.accountName ?? existing?.accountName ?? "";
  const nextLocation = input.locationName ?? existing?.locationName ?? "";
  const nextEmail = input.connectedEmail ?? existing?.connectedEmail ?? "";
  const nextExpires = input.expiresAt ?? existing?.expiresAt ?? "";

  db.prepare(
    `INSERT INTO gbp_connections (
      business_id, access_token, refresh_token, expires_at,
      account_name, location_name, connected_email, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(business_id) DO UPDATE SET
      access_token = excluded.access_token,
      refresh_token = excluded.refresh_token,
      expires_at = excluded.expires_at,
      account_name = excluded.account_name,
      location_name = excluded.location_name,
      connected_email = excluded.connected_email,
      updated_at = excluded.updated_at`
  ).run(
    input.businessId,
    encryptSecret(input.accessToken),
    encryptSecret(nextRefresh),
    nextExpires,
    nextAccount,
    nextLocation,
    nextEmail,
    now
  );

  updateBusiness(input.businessId, {
    gbpConnected: Boolean(input.accessToken || nextRefresh),
    ...(nextLocation ? { gbpLocationName: nextLocation } : {}),
  });

  return getGbpConnectionInfo(input.businessId)!;
}

export function upsertDailyTask(task: DailyTask): DailyTask {
  const db = getDb();
  const existing = db
    .prepare(
      "SELECT id FROM daily_tasks WHERE business_id = ? AND task_type = ? AND status = 'open' LIMIT 1"
    )
    .get(task.businessId, task.taskType) as { id: string } | undefined;

  if (existing) {
    db.prepare(
      "UPDATE daily_tasks SET title = ?, detail = ?, priority = ?, due_date = ? WHERE id = ?"
    ).run(task.title, task.detail, task.priority, task.dueDate, existing.id);
    return { ...task, id: existing.id };
  }

  db.prepare(
    `INSERT INTO daily_tasks (
      id, business_id, task_type, title, detail, priority, status, due_date, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    task.id,
    task.businessId,
    task.taskType,
    task.title,
    task.detail,
    task.priority,
    task.status,
    task.dueDate,
    task.createdAt
  );
  return task;
}

export function listDailyTasks(businessId?: string): DailyTask[] {
  const db = getDb();
  const rows = businessId
    ? (db
        .prepare(
          `SELECT t.*, b.name AS business_name FROM daily_tasks t
           JOIN businesses b ON b.id = t.business_id
           WHERE t.business_id = ? ORDER BY CASE t.status WHEN 'open' THEN 0 ELSE 1 END, t.created_at DESC`
        )
        .all(businessId) as Record<string, unknown>[])
    : (db
        .prepare(
          `SELECT t.*, b.name AS business_name FROM daily_tasks t
           JOIN businesses b ON b.id = t.business_id
           ORDER BY CASE t.status WHEN 'open' THEN 0 ELSE 1 END, t.created_at DESC`
        )
        .all() as Record<string, unknown>[]);

  return rows.map((row) => ({
    id: String(row.id),
    businessId: String(row.business_id),
    businessName: String(row.business_name ?? ""),
    taskType: String(row.task_type) as DailyTask["taskType"],
    title: String(row.title),
    detail: String(row.detail ?? ""),
    priority: String(row.priority) as DailyTask["priority"],
    status: String(row.status) as DailyTask["status"],
    dueDate: String(row.due_date),
    createdAt: String(row.created_at),
  }));
}

export function updateDailyTaskStatus(
  taskId: string,
  status: DailyTask["status"]
): boolean {
  const db = getDb();
  const res = db
    .prepare("UPDATE daily_tasks SET status = ? WHERE id = ?")
    .run(status, taskId);
  return Number(res.changes) > 0;
}

export function saveKpiSnapshot(snapshot: KpiSnapshot): KpiSnapshot {
  const db = getDb();
  db.prepare(
    `INSERT INTO kpi_snapshots (
      id, business_id, period_start, period_end, calls, website_clicks,
      direction_requests, search_impressions, maps_impressions, source, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    snapshot.id,
    snapshot.businessId,
    snapshot.periodStart,
    snapshot.periodEnd,
    snapshot.calls,
    snapshot.websiteClicks,
    snapshot.directionRequests,
    snapshot.searchImpressions,
    snapshot.mapsImpressions,
    snapshot.source,
    snapshot.createdAt
  );
  return snapshot;
}

export function listKpiSnapshots(businessId: string): KpiSnapshot[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM kpi_snapshots WHERE business_id = ? ORDER BY period_end DESC LIMIT 12"
    )
    .all(businessId) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    businessId: String(row.business_id),
    periodStart: String(row.period_start),
    periodEnd: String(row.period_end),
    calls: Number(row.calls),
    websiteClicks: Number(row.website_clicks),
    directionRequests: Number(row.direction_requests),
    searchImpressions: Number(row.search_impressions),
    mapsImpressions: Number(row.maps_impressions),
    source: String(row.source) as KpiSnapshot["source"],
    createdAt: String(row.created_at),
  }));
}

export function createApprovalToken(input: {
  businessId: string;
  label?: string;
  expiresInDays?: number;
}): ApprovalTokenInfo {
  const db = getDb();
  const token = crypto.randomBytes(18).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + (input.expiresInDays ?? 14) * 86400000
  ).toISOString();
  const entry: ApprovalTokenInfo = {
    token,
    businessId: input.businessId,
    label: input.label?.trim() || "Client Approval Link",
    expiresAt,
    createdAt: now.toISOString(),
  };
  db.prepare(
    `INSERT INTO approval_tokens (token, business_id, label, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    entry.token,
    entry.businessId,
    entry.label,
    entry.expiresAt,
    entry.createdAt
  );
  return entry;
}

export function listApprovalTokens(businessId: string): ApprovalTokenInfo[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM approval_tokens WHERE business_id = ? ORDER BY created_at DESC LIMIT 10"
    )
    .all(businessId) as Record<string, unknown>[];
  return rows.map((r) => ({
    token: String(r.token),
    businessId: String(r.business_id),
    label: String(r.label),
    expiresAt: String(r.expires_at),
    createdAt: String(r.created_at),
  }));
}

export function getApprovalToken(token: string): ApprovalTokenInfo | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM approval_tokens WHERE token = ?")
    .get(token) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    token: String(row.token),
    businessId: String(row.business_id),
    label: String(row.label),
    expiresAt: String(row.expires_at),
    createdAt: String(row.created_at),
  };
}

export function getValidApprovalToken(
  token: string
): { ok: true; record: ApprovalTokenInfo } | { ok: false; status: 404 | 410; error: string } {
  const record = getApprovalToken(token);
  if (!record) return { ok: false, status: 404, error: "Approval link not found" };
  if (new Date(record.expiresAt).getTime() < Date.now()) {
    return { ok: false, status: 410, error: "Approval link has expired" };
  }
  return { ok: true, record };
}

export function saveRankScan(scan: RankScanResult): RankScanResult {
  const db = getDb();
  db.prepare(
    `INSERT INTO rank_scans (
      id, business_id, keyword, grid_size, radius_km, avg_rank, cells_json, source, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    scan.id,
    scan.businessId,
    scan.keyword,
    scan.gridSize,
    scan.radiusKm,
    scan.avgRank,
    JSON.stringify(scan.cells),
    scan.source,
    scan.createdAt
  );
  return scan;
}

export function listRankScans(businessId: string): RankScanResult[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM rank_scans WHERE business_id = ? ORDER BY created_at DESC LIMIT 10"
    )
    .all(businessId) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    businessId: String(row.business_id),
    keyword: String(row.keyword),
    gridSize: Number(row.grid_size),
    radiusKm: Number(row.radius_km),
    avgRank: row.avg_rank === null ? null : Number(row.avg_rank),
    cells: safeJson(row.cells_json, []),
    source: String(row.source) as RankScanResult["source"],
    createdAt: String(row.created_at),
  }));
}

export function getBusinessWorkspace(idOrSlug: string): BusinessWorkspace | null {
  const business = getBusinessByIdOrSlug(idOrSlug);
  if (!business) return null;
  return {
    business,
    latestAudit: getLatestAudit(business.id),
    fixes: listAgentFixes(business.id),
    reviews: listReviews(business.id),
    posts: listPosts(business.id),
    qna: listQna(business.id),
    activities: listActivityLogs(business.id),
    connection: getGbpConnectionInfo(business.id),
    dailyTasks: listDailyTasks(business.id),
    kpiSnapshots: listKpiSnapshots(business.id),
    rankScans: listRankScans(business.id),
    approvalTokens: listApprovalTokens(business.id),
  };
}

export function getRawSecrets(): {
  geminiApiKey: string;
  openaiApiKey: string;
  googlePlacesApiKey: string;
  gbpAccessToken: string;
  googleClientId: string;
  googleClientSecret: string;
} {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM settings").all() as {
    key: string;
    value: string;
  }[];
  const map = new Map(rows.map((r) => [r.key, decryptSecret(r.value)]));
  return {
    geminiApiKey: process.env.GEMINI_API_KEY || map.get("geminiApiKey") || "",
    openaiApiKey: process.env.OPENAI_API_KEY || map.get("openaiApiKey") || "",
    googlePlacesApiKey:
      process.env.GOOGLE_PLACES_API_KEY || map.get("googlePlacesApiKey") || "",
    gbpAccessToken: process.env.GBP_ACCESS_TOKEN || map.get("gbpAccessToken") || "",
    googleClientId: process.env.GOOGLE_CLIENT_ID || map.get("googleClientId") || "",
    googleClientSecret:
      process.env.GOOGLE_CLIENT_SECRET || map.get("googleClientSecret") || "",
  };
}

export function getIntegrationConfigStatus(): IntegrationConfigStatus {
  const secrets = getRawSecrets();
  const geminiConfigured = Boolean(secrets.geminiApiKey);
  const openaiConfigured = Boolean(secrets.openaiApiKey);
  let activeAiEngine = "32-Point GBP Completeness Rubric (Local)";
  if (geminiConfigured) {
    activeAiEngine = "Gemini Live Agent + GBP Rubric";
  } else if (openaiConfigured) {
    activeAiEngine = "OpenAI Live Agent + GBP Rubric";
  }

  return {
    geminiConfigured,
    openaiConfigured,
    googlePlacesConfigured: Boolean(secrets.googlePlacesApiKey),
    gbpOAuthConfigured: Boolean(secrets.gbpAccessToken),
    googleOAuthClientConfigured: Boolean(
      secrets.googleClientId && secrets.googleClientSecret
    ),
    authGuardEnabled: Boolean(
      process.env.GBP_API_SECRET || process.env.GBP_ADMIN_PASSWORD
    ),
    activeAiEngine,
  };
}

export function saveIntegrationSecrets(
  patch: Partial<{
    geminiApiKey: string;
    openaiApiKey: string;
    googlePlacesApiKey: string;
    gbpAccessToken: string;
    googleClientId: string;
    googleClientSecret: string;
  }>
): IntegrationConfigStatus {
  const db = getDb();
  const now = new Date().toISOString();
  const upsert = db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  );
  for (const [key, val] of Object.entries(patch)) {
    if (typeof val === "string") {
      if (val.trim() === "") {
        db.prepare("DELETE FROM settings WHERE key = ?").run(key);
      } else {
        upsert.run(key, encryptSecret(val.trim()), now);
      }
    }
  }
  return getIntegrationConfigStatus();
}
