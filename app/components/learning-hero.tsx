import { TopicArt } from './topic-art';

export function LearningHero({ kind }: { kind: 'today' | 'review' }) {
  const today = kind === 'today';
  return <header className={`learning-header learning-hero learning-hero--${kind}`}>
    <div className="learning-hero-copy">
      <h1>{today ? 'TODAY & REVIEW' : 'YOUR REVIEW'}</h1>
      <p>{today ? 'Build your daily session or practise your saved review words. Recall first, then read, listen and use German.' : 'Revisit saved words and practise past mistakes in fresh situations.'}</p>
      <div className="learning-hero-tags" aria-label={today ? 'Session activities' : 'Review activities'}>
        {(today ? ['Recall', 'Read & listen', 'Use German'] : ['Saved words', 'Vocabulary', 'Fresh practice']).map(label => <span key={label}>{label}</span>)}
      </div>
    </div>
    <div className="learning-hero-art" aria-hidden="true">
      {today ? <img src="/illustrations/gouache-reading-room.webp" alt="" width="960" height="640" loading="eager" fetchPriority="high" decoding="async" /> : <><TopicArt kind="learn" className="learning-hero-book" /><TopicArt kind="nature" className="learning-hero-plant" /></>}
    </div>
  </header>;
}
