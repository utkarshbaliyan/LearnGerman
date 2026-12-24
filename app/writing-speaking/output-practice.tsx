'use client';
import { useState } from 'react';
import { Check, Mic, Square } from 'lucide-react';
import { PronounceButton } from '@/app/components/pronounce-button';
import { useAnswerRecorder } from '@/app/hooks/use-answer-recorder';
import { useDraftOwner } from '@/app/hooks/use-draft-owner';
import { OUTPUT_TEXT_LIMIT, readOutputDraft, writeOutputDraft, type OutputDraft } from '@/app/lib/output-drafts';
import type { OutputExample } from '@/app/lib/output-practice-content';

const WRITING_CHECKS = ['Every verb matches its subject and is in the right place.', 'Every noun has a capital letter.'];
const SPEAKING_CHECKS = ['I answered every question in full sentences.', 'I spoke without reading a text.', 'Someone who doesn’t know me could understand my recording.'];
const EMPTY: OutputDraft = { text: '', done: false };

export type PracticeTask = { id: string; writing: string; writingSize: string; speakingSize: string; questions: string[] };

function Checks({ items }: { items: string[] }) {
  return <fieldset className="wsp-checks"><legend>Check it yourself</legend>
    {items.map(item => <label key={item}><input type="checkbox" /><span>{item}</span></label>)}
  </fieldset>;
}

export function OutputPractice({ task, example }: { task: PracticeTask; example: OutputExample }) {
  const owner = useDraftOwner();
  const [draft, setDraft] = useState(EMPTY), [saved, setSaved] = useState(true), [compare, setCompare] = useState(false);
  const [loadedOwner, setLoadedOwner] = useState<string | null>(null);
  const recorder = useAnswerRecorder();

  // Load once the owner is known. After an account switch, never carry one account's text over.
  if (owner !== null && owner !== loadedOwner) {
    setLoadedOwner(owner); setSaved(Boolean(owner));
    setDraft(owner ? readOutputDraft(localStorage, owner, task.id) : EMPTY);
  }
  const ready = loadedOwner !== null;

  function change(next: OutputDraft) {
    setDraft(next);
    setSaved(Boolean(owner) && writeOutputDraft(localStorage, owner!, task.id, next));
  }
  const words = draft.text.trim() ? draft.text.trim().split(/\s+/).length : 0;

  return <>
    <section className="wsp-panel" aria-labelledby="write-title">
      <h2 id="write-title">1. Write</h2>
      <p className="wsp-task">{task.writing}</p>
      <p className="wsp-note">Aim for: {task.writingSize.replace(/^A /, 'a ').replace(' · ', ', ')}. Shorter is fine if your message is clear.</p>
      <h3>Useful phrases</h3>
      <ul className="wsp-phrases">{example.phrases.map(([german, english]) => <li key={german}><strong lang="de">{german}</strong><span>{english}</span></li>)}</ul>
      <label className="wsp-label" htmlFor="output-text">Your text in German</label>
      <textarea id="output-text" lang="de" rows={9} maxLength={OUTPUT_TEXT_LIMIT} spellCheck={false} value={draft.text} disabled={!ready} aria-describedby="output-status"
        onChange={event => change({ ...draft, text: event.target.value })} />
      <p className="wsp-note" id="output-status"><span>{words} {words === 1 ? 'word' : 'words'}</span> · {!ready ? 'Loading your text…' : saved ? 'Saved in this browser only. Signing out removes texts saved while signed in.' : <strong role="alert">This browser can’t save your text. Copy it before you leave.</strong>}</p>
      <button type="button" className="exam-button exam-button-primary" aria-expanded={compare} aria-controls="writing-example" onClick={() => setCompare(value => !value)}>{compare ? 'Hide example' : 'Compare with an example'}</button>
      <div id="writing-example" hidden={!compare}>
        <h3>Example answer</h3>
        <p className="wsp-example" lang="de">{example.writing}</p>
        <Checks items={[...example.points, ...WRITING_CHECKS]} />
      </div>
    </section>
    <section className="wsp-panel" aria-labelledby="speak-title">
      <h2 id="speak-title">2. Speak</h2>
      <p>Answer each question aloud, then listen to yourself. Aim for {task.speakingSize.replace(' per answer', '')} each time.</p>
      <p className="wsp-note">Recordings are not uploaded. They disappear when you leave this page. Each one can be up to 90 seconds long.</p>
      <ol className="wsp-questions">{task.questions.map((question, index) => {
        const recording = recorder.active === index, url = recorder.recordings[index];
        return <li key={question}>
          <div className="wsp-question"><strong lang="de">{question}</strong><PronounceButton text={question} label={`Listen to question ${index + 1}`} /></div>
          {recording
            ? <button type="button" className="exam-button exam-button-primary" onClick={recorder.stop}><Square aria-hidden="true" />Stop recording</button>
            : <button type="button" className="exam-button" disabled={recorder.active !== null} aria-label={`${url ? 'Record again' : 'Record'}: question ${index + 1}`} onClick={() => void recorder.start(index)}><Mic aria-hidden="true" />{url ? 'Record again' : 'Record'}</button>}
          {url && !recording && <audio controls src={url} aria-label={`Your answer to question ${index + 1}`} />}
          {recorder.error?.index === index && <p role="alert">{recorder.error.message}</p>}
          <details><summary>Example answer</summary><div className="wsp-question"><p lang="de">{example.speaking[index]}</p><PronounceButton text={example.speaking[index]} label={`Listen to the example for question ${index + 1}`} /></div></details>
        </li>;
      })}</ol>
      <Checks items={SPEAKING_CHECKS} />
    </section>
    <section className="wsp-finish" aria-label="Finish this task">
      <button type="button" className={`exam-button${draft.done ? '' : ' exam-button-primary'}`} disabled={!ready} aria-pressed={draft.done} onClick={() => change({ ...draft, done: !draft.done })}><Check aria-hidden="true" />{draft.done ? 'Done. Tap to undo' : 'Mark as done'}</button>
      <p className="wsp-note">Nobody marks these answers. Ask a teacher or a fluent speaker when you need corrections.</p>
    </section>
  </>;
}
