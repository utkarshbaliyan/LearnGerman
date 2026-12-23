import type { ReadingSentenceTranslation } from '@/app/lib/reading-sentence-translations';
import type { StoryKeyWord } from '@/app/lib/story-key-words';

/** Rendered on the server, so the English help the page promises is there without JavaScript. */
export function StoryStudyNotes({ title, words, translations, english }: {
  title: string; words: StoryKeyWord[]; translations?: ReadingSentenceTranslation[][] | null; english?: string;
}) {
  const paragraphs = translations?.map(paragraph => paragraph.map(sentence => sentence.en).join(' ')) ?? (english ? [english] : []);
  if (!words.length && !paragraphs.length) return null;
  return <section className="story-study-notes" aria-label="Vocabulary and translation">
    {words.length > 0 && <><h2>Useful words from this story</h2>
      <dl>{words.map(word => <div key={word.german}><dt lang="de">{word.german}</dt><dd>{word.english}</dd></div>)}</dl></>}
    {paragraphs.length > 0 && <details><summary>Full English translation of “<span lang="de">{title}</span>”</summary>
      {paragraphs.map((paragraph, index) => <p key={index} lang="en">{paragraph}</p>)}</details>}
  </section>;
}
