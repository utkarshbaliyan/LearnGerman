import { readFileSync } from 'node:fs';

// What a learner can do after each library story: a level line, then "number goal".
export function readStoryGoals() {
  const goals = {};
  let level;
  for (const line of readFileSync(new URL('../../content/reading/goals.txt', import.meta.url), 'utf8').split('\n').map(l => l.trim()).filter(Boolean)) {
    if (/^[ABC][12]$/.test(line)) { level = line; continue; }
    const [, number, goal] = line.match(/^(\d+) (.+)$/);
    if (goals[`${level}-${number}`]) throw new Error(`${level} ${number}: goal written twice`);
    goals[`${level}-${number}`] = goal;
  }
  return goals;
}
