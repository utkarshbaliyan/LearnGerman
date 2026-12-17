export type HomeSection = 'stories' | 'books' | 'video-course' | 'podcasts' | 'vocabulary' | 'grammar' | 'active';

export function HomeSectionArt({ section, className = 'home-section-art', eager = false }: { section: HomeSection; className?: string; eager?: boolean }) {
  return <div className={className}>
    <img src={`/illustrations/gouache-${section}.webp`} alt="" width={512} height={512}
      loading={eager ? 'eager' : 'lazy'} decoding="async" />
  </div>;
}
