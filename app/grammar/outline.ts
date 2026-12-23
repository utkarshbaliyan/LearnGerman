import { GRAMMAR_LEVELS, GRAMMAR_MODULES, LIVE_GRAMMAR_LESSONS, type GrammarLevel, type GrammarModule } from './course';

/** What the course overview needs, without lesson text or exercises. Build it on the server only. */
export type GrammarOutline = { levels: GrammarLevel[]; modules: GrammarModule[]; requiredSets: Record<string, string[]> };

export const GRAMMAR_OUTLINE: GrammarOutline = {
  levels: GRAMMAR_LEVELS,
  modules: GRAMMAR_MODULES,
  requiredSets: Object.fromEntries(Object.entries(LIVE_GRAMMAR_LESSONS).map(([id, lesson]) =>
    [id, [...new Set(lesson.exercises.map(exercise => exercise.group ?? 'Core practice'))]])),
};
