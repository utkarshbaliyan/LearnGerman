import { pageMetadata, PRIVATE_PAGE_METADATA, breadcrumbs } from '@/app/lib/seo';
import { storyLevelPath } from '@/app/lib/story-levels';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { ReceptionWorkspace } from '@/app/components/reception-workspace';
import { getReceptionLesson, getReceptionAudio } from '@/app/lib/reception';
export async function generateMetadata({params}:{params:Promise<{lessonId:string}>}){
 const lesson=getReceptionLesson((await params).lessonId);
 return lesson ? pageMetadata(`${lesson.title} — ${lesson.level} German Practice`, `Practise ${lesson.level} German reading and listening with everyday situations, audio and comprehension activities. ${lesson.title}.`, `/stories/practice/${lesson.id}`) : { title: 'Practice not found', ...PRIVATE_PAGE_METADATA };
}
export default async function ReceptionPage({params}:{params:Promise<{lessonId:string}>}){
 const lesson=getReceptionLesson((await params).lessonId);if(!lesson)notFound();
 const audio=Object.fromEntries([...lesson.guided,...lesson.transfer].filter(a=>a.skill==='listening').map(a=>[a.id,getReceptionAudio(a.id)!]));
 return <div className="site-shell"><SiteHeader active="stories"/><main className="reading-reader reception-page"><StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'German stories', path: '/stories' }, { name: 'Read & listen practice', path: '/stories/practice' }, { name: lesson.title, path: `/stories/practice/${lesson.id}` }])} /><p className="reading-breadcrumb"><Link href={storyLevelPath(lesson.level)}>← {lesson.level} stories</Link> · <Link href="/stories/practice">All read &amp; listen tasks</Link></p><header><span className="reading-eyebrow">{lesson.level} · Chapter {lesson.chapter} · Read & listen</span><h1>{lesson.title}</h1><p>Two short activities. One at a time.</p></header><ReceptionWorkspace key={lesson.id} lesson={lesson} audio={audio}/></main></div>;
}
