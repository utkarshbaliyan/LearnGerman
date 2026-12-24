import { GrammarHub } from './grammar-app';
import { GRAMMAR_OUTLINE } from './outline';

export default async function GrammarPage({
  searchParams,
}: {
  searchParams: Promise<{ lesson?: string | string[] }>;
}) {
  const requested = (await searchParams).lesson;
  const lesson = Array.isArray(requested) ? requested[0] : requested;
  return <GrammarHub initialLessonId={lesson ?? null} outline={GRAMMAR_OUTLINE} />;
}
