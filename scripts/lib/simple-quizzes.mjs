import { readFileSync, readdirSync } from 'node:fs';

// A1 and A2 quizzes are written in plain text, one question per line:
//   German prompt = English | correct = English | wrong = English | wrong = English | words from the story
// English is optional for names and numbers. The last field is a short excerpt
// (or several joined with " + "); the whole sentence around it becomes the evidence.
const directory = new URL('../../content/reading/quizzes/simple/', import.meta.url);

export function sentenceAround(source, snippet) {
  const text = source.normalize('NFC').replace(/\s+/gu, ' ');
  const at = text.indexOf(snippet);
  if (at < 0) return null;
  const before = [...text.slice(0, at + 1).matchAll(/[.!?…][“‘]?\s+/gu)].at(-1);
  const start = before ? before.index + before[0].length : 0;
  const tail = text.slice(at + snippet.length - 1).match(/[.!?…][“‘]?(?=\s|$)/u);
  const end = tail ? at + snippet.length - 1 + tail.index + tail[0].length : text.length;
  return text.slice(start, end).trim();
}

const count = (text, mark) => text.split(mark).length - 1;
function quoted(sentence) {
  const balanced = count(sentence, '„') === count(sentence, '“') ? sentence.replaceAll('„', '‚').replaceAll('“', '‘') : sentence.replace(/[„“]/gu, '');
  return `„${balanced}“`;
}

function skillFor(prompt) {
  if (/^Warum/u.test(prompt)) return 'cause';
  if (/zuerst|danach|\bdann\b|\bnach\b.*(?:Essen|Kurs)|am Ende/u.test(prompt)) return 'sequence';
  return 'detail';
}

export function parseSimpleQuizzes(source, level, stories) {
  const byNumber = new Map(stories.filter(s => s.level === level).map(s => [s.number, s]));
  const quizzes = {}, problems = [];
  let story;
  for (const line of source.split('\n').map(l => l.trim()).filter(Boolean)) {
    if (line.startsWith('#')) {
      story = byNumber.get(Number(line.slice(1)));
      if (!story) throw new Error(`${level} ${line}: no such story`);
      if (quizzes[story.id]) throw new Error(`${level} ${line}: written twice`);
      quizzes[story.id] = [];
      continue;
    }
    const fields = line.split(' | ').map(f => f.trim());
    if (fields.length !== 5) throw new Error(`${story.id}: five fields expected: ${line}`);
    const pairs = fields.slice(0, 4).map(f => { const [german, english = german] = f.split(' = '); return { german, english }; });
    const evidence = [...new Set(fields[4].split(' + ').map(snippet => {
      const sentence = sentenceAround(story.text, snippet);
      if (!sentence) problems.push(`${story.id}: not in the story: ${snippet}`);
      return sentence ?? '';
    }))];
    quizzes[story.id].push({
      skill: skillFor(pairs[0].german), prompt: pairs[0].german,
      options: pairs.slice(1).map(p => p.german), answer: 0,
      explanation: `Im Text: ${evidence.map(quoted).join(' … ')}`, evidence,
      english: { prompt: pairs[0].english, options: pairs.slice(1).map(p => p.english) },
    });
  }
  if (problems.length) throw new Error(problems.join('\n'));
  return quizzes;
}

export function readSimpleQuizzes(stories) {
  const quizzes = {};
  for (const file of readdirSync(directory).filter(f => f.endsWith('.txt')).sort())
    Object.assign(quizzes, parseSimpleQuizzes(readFileSync(new URL(file, directory), 'utf8'), file.slice(0, 2).toUpperCase(), stories));
  return quizzes;
}
