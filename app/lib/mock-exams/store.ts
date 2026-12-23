import type { ExamAttemptRecord } from "./types";

export const EXAM_DAILY_QUOTA = 12;

export type StoredExamAttempt = {
  record: ExamAttemptRecord;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export function examDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export async function reserveExamQuota(db: D1Database, userId: string, units = 1, limit = EXAM_DAILY_QUOTA) {
  if (!Number.isInteger(units) || units < 1 || units > limit) throw new RangeError("Invalid exam quota units.");
  return db.prepare(
    "INSERT INTO exam_quotas (user_id, day, used) VALUES (?, ?, ?) ON CONFLICT (user_id, day) DO UPDATE SET used = used + excluded.used WHERE used + excluded.used <= ? RETURNING used",
  ).bind(userId, examDay(), units, limit).first<{ used: number }>();
}

export async function readExamQuota(db: D1Database, userId: string) {
  const row = await db.prepare("SELECT used FROM exam_quotas WHERE user_id = ? AND day = ?").bind(userId, examDay()).first<{ used: number }>();
  const used = row?.used ?? 0;
  return { day: examDay(), used, limit: EXAM_DAILY_QUOTA, remaining: Math.max(0, EXAM_DAILY_QUOTA - used) };
}

export async function readExamAttempt(db: D1Database, userId: string, attemptId: string): Promise<StoredExamAttempt | null> {
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(attemptId)) return null;
  const row = await db.prepare("SELECT data, version, created_at, updated_at FROM exam_attempts WHERE user_id = ? AND attempt_id = ?")
    .bind(userId, attemptId).first<{ data: string; version: number; created_at: string; updated_at: string }>();
  if (!row) return null;
  try {
    const record = JSON.parse(row.data) as ExamAttemptRecord;
    if (!record || record.attemptId !== attemptId) return null;
    return { record, version: row.version, createdAt: row.created_at, updatedAt: row.updated_at };
  } catch {
    return null;
  }
}

export async function saveExamAttempt(db: D1Database, userId: string, stored: StoredExamAttempt) {
  const now = new Date().toISOString();
  const result = stored.version === 0
    ? await db.prepare("INSERT INTO exam_attempts (user_id, attempt_id, data, version, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT DO NOTHING")
      .bind(userId, stored.record.attemptId, JSON.stringify(stored.record), now, now).run()
    : await db.prepare("UPDATE exam_attempts SET data = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND attempt_id = ? AND version = ?")
      .bind(JSON.stringify(stored.record), now, userId, stored.record.attemptId, stored.version).run();
  if (!result.meta.changes) return false;
  stored.version += 1;
  stored.updatedAt = now;
  return true;
}

export async function listExamAttempts(db: D1Database, userId: string) {
  const rows = await db.prepare("SELECT attempt_id, data, version, created_at, updated_at FROM exam_attempts WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30")
    .bind(userId).all<{ attempt_id: string; data: string; version: number; created_at: string; updated_at: string }>();
  const attempts: { attemptId: string; examId: string; level: string; mode: string; scope: string; writtenStatus: string; speakingStatus: string; createdAt: string; updatedAt: string; writtenPoints?: number; totalPoints?: number; pass?: boolean }[] = [];
  for (const row of rows.results ?? []) {
    try {
      const record = JSON.parse(row.data) as ExamAttemptRecord;
      attempts.push({
        attemptId: row.attempt_id,
        examId: record.examId,
        level: record.examId.startsWith("a1") ? "A1" : "A2",
        mode: record.mode,
        scope: record.scope ?? "full",
        writtenStatus: record.written.status,
        speakingStatus: record.speaking.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      });
    } catch { /* Skip corrupt rows rather than failing the whole list. */ }
  }
  return attempts;
}

export async function deleteExamAttempt(db: D1Database, userId: string, attemptId: string) {
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(attemptId)) return false;
  const result = await db.prepare("DELETE FROM exam_attempts WHERE user_id = ? AND attempt_id = ?")
    .bind(userId, attemptId).run();
  return Boolean(result.meta.changes);
}

export async function countExamAttempts(db: D1Database, userId: string) {
  const row = await db.prepare("SELECT count(*) AS n FROM exam_attempts WHERE user_id = ?").bind(userId).first<{ n: number }>();
  return row?.n ?? 0;
}
