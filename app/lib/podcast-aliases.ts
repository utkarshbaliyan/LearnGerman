// Retired podcast slugs that redirect to the current companion while keeping learner progress.
export const PODCAST_SLUG_ALIASES: Record<string, string> = {
  'a1-first-24-hours-germany': 'a1-karte-ab-10-euro-baeckerei',
};

export function resolvePodcastSlug(slug: string): string {
  return Object.hasOwn(PODCAST_SLUG_ALIASES, slug) ? PODCAST_SLUG_ALIASES[slug] : slug;
}
