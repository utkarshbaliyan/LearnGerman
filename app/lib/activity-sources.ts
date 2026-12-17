import type { LearningProgress } from './learning-state';
import { validActivityTime } from './daily-learning';
import { readAllEpisodes } from '@/app/video-course/progress';

/** Timestamped practice events stored with the synced learning progress. */
export function learningPracticeTimes(progress: LearningProgress) {
  const times: number[] = [];
  for (const recall of Object.values(progress.recalls ?? {})) if (validActivityTime(recall.at)) times.push(recall.at);
  for (const session of Object.values(progress.sessions ?? {})) if (validActivityTime(session.finishedAt)) times.push(session.finishedAt);
  for (const event of Object.values(progress.activity ?? {})) if (validActivityTime(event.at)) times.push(event.at);
  return times;
}

/** Video-course activity lives in its own local store; reuse its saved timestamps. */
export function videoPracticeTimes(now = Date.now()) {
  try {
    const times: number[] = [];
    for (const episode of Object.values(readAllEpisodes())) {
      for (const at of [episode.firstPassedAt, episode.passedAt, episode.lastReviewedAt, episode.updatedAt]) {
        if (validActivityTime(at) && at > 0 && at <= now) times.push(at);
      }
    }
    return times;
  } catch { return []; }
}
