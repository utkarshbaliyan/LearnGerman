import { GrammarHub } from './grammar-app';

export default async function GrammarPage({
  searchParams,
}: {
  searchParams: Promise<{ lesson?: string | string[] }>;
}) {
  const requested = (await searchParams).lesson;
  const lesson = Array.isArray(requested) ? requested[0] : requested;
  return <GrammarHub initialLessonId={lesson ?? null} />;
}
