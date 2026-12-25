import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('stories and grammar lessons link to each other within their level', async () => {
  const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, server: { middlewareMode: true, ws: false, watch: null } });
  try {
    const { lessonsForStory, storiesForLesson } = await vite.ssrLoadModule('/app/lib/story-grammar.ts');
    const { READING_STORIES } = await vite.ssrLoadModule('/app/lib/reading-path.ts');
    const { ALL_GRAMMAR_LESSONS } = await vite.ssrLoadModule('/app/grammar/course.ts');
    const released = new Set(ALL_GRAMMAR_LESSONS.filter(lesson => lesson.released).map(lesson => lesson.id));
    const linkedLessons = new Set();
    for (const story of READING_STORIES) {
      const ids = lessonsForStory(story.id);
      assert.ok(ids.length === 1 || ids.length === 2, story.id);
      assert.equal(new Set(ids).size, ids.length, story.id);
      for (const id of ids) {
        assert.ok(released.has(id) && id.startsWith(`${story.level.toLowerCase()}-`), `${story.id} -> ${id}`);
        linkedLessons.add(id);
      }
    }
    const linkedStories = [];
    for (const id of released) {
      const stories = storiesForLesson(id);
      if (id.startsWith('c1-')) { assert.equal(stories.length, 0, id); continue; }
      assert.equal(stories.length, 3, id);
      assert.ok(stories.every(story => id.startsWith(`${story.level.toLowerCase()}-`)), id);
      assert.ok(linkedLessons.has(id), `no story links ${id}`);
      linkedStories.push(...stories.map(story => story.id));
    }
    assert.equal(new Set(linkedStories).size, linkedStories.length, 'every lesson links different stories');
    // Path stories keep their own lesson; other stories use a topic match where their note names one.
    assert.deepEqual(lessonsForStory('reading-a1-06-v1'), ['a1-1-6']);
    assert.deepEqual(lessonsForStory('reading-b1-02-v2'), ['b1-1-2']);
    const genitive = READING_STORIES.find(story => story.level === 'B1' && story.number > 24 && String(story.grammar).startsWith('Genitive'));
    assert.deepEqual(lessonsForStory(genitive.id), ['b1-1-2']);
  } finally { await vite.close(); }
});
