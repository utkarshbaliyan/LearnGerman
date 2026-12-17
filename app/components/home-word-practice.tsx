'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useVocabularyProgress } from '@/app/hooks/use-vocabulary-progress';
import { playVocabularyWord, stopVocabularyAudio } from '@/app/lib/vocabulary-audio';
import type { VocabularyWord } from '@/app/vocabulary/data';
import { VocabularyPractice } from '@/app/vocabulary/practice';

export function HomeWordPractice({ words, member }: { words: VocabularyWord[]; member: boolean }) {
  const { progress, hydrated, recordGuess, rateFlashcard, storageError } = useVocabularyProgress(words);

  useEffect(() => () => stopVocabularyAudio(), []);

  return <section className="home-block home-word-practice" aria-label="Vocabulary practice">
    <VocabularyPractice compact words={words} progress={progress} hydrated={hydrated}
      recordGuess={recordGuess} rateFlashcard={rateFlashcard} pronounce={(word) => { void playVocabularyWord(word); }} />
    {storageError && <p role="alert">{storageError}</p>}
    <div className="home-word-practice-links">
      <Link href="/vocabulary">Open the word library <ArrowRight aria-hidden="true" /></Link>
      <Link href={member ? '/?view=review' : '/vocabulary?view=practice'}>{member ? 'Review saved words' : 'More practice & review'} <ArrowRight aria-hidden="true" /></Link>
    </div>
  </section>;
}
