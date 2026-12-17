'use client';
import { LEARNING_STORAGE_KEY, addLearningActivity, readLearningProgress, type LearningActivityKind } from './learning-state';
import { PROGRESS_SYNCED_EVENT } from './cloud-progress-keys';

/** Record a timestamped practice event in the account-synced learning store. */
export function recordLearningActivity(kind: LearningActivityKind, id: string, at = Date.now()) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false;
  try {
    const current = readLearningProgress(JSON.parse(localStorage.getItem(LEARNING_STORAGE_KEY) ?? '{}'));
    const next = addLearningActivity(current, kind, id, at);
    if (next === current) return false;
    localStorage.setItem(LEARNING_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PROGRESS_SYNCED_EVENT));
    void import('./cloud-progress-save').then(({ queueCloudProgress }) => queueCloudProgress('learning', next)).catch(() => {});
    return true;
  } catch { return false; }
}
