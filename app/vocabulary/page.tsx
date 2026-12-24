import { A1_VOCABULARY, VOCABULARY_LEVEL_COUNTS } from '@/app/vocabulary/data';
import { VocabularyLibrary } from '@/app/vocabulary/vocabulary-library';

export default function VocabularyPage() {
  return <>
    <link rel="preload" as="image" href="/illustrations/topic-shopping.webp" fetchPriority="high" />
    <VocabularyLibrary starterWords={A1_VOCABULARY} levelCounts={VOCABULARY_LEVEL_COUNTS} />
  </>;
}
