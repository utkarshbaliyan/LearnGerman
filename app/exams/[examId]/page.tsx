import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/app/components/site-header";
import { StructuredData } from "@/app/components/structured-data";
import { ExamOverview } from "@/app/components/exam-overview";
import { getExamSummary } from "@/app/lib/mock-exams/registry";
import { breadcrumbs, pageMetadata, PRIVATE_PAGE_METADATA } from "@/app/lib/seo";

type Props = { params: Promise<{ examId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { examId } = await params;
  const summary = getExamSummary(examId);
  if (!summary) return { title: "Mock exam not found | LeseLaut" };
  // The start screens of the ten tests are nearly identical. /exams/a1 and /exams/a2 are the search pages.
  return { ...pageMetadata(
    `${summary.title} mock exam`,
    `Practise Goethe-Zertifikat ${summary.level} with ${summary.title}: Hören, Lesen, Schreiben and Sprechen with or without a timer, or take the full timed mock exam.`,
    `/exams/${summary.id}`,
  ), ...PRIVATE_PAGE_METADATA };
}

export default async function ExamTestPage({ params }: Props) {
  const { examId } = await params;
  const summary = getExamSummary(examId);
  if (!summary) notFound();
  return (
    <div className="site-shell">
      <SiteHeader active="exams" />
      <StructuredData data={breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Mock exams", path: "/exams" },
        { name: `Goethe ${summary.level} mock exam`, path: `/exams/${summary.level.toLowerCase()}` },
        { name: summary.title, path: `/exams/${summary.id}` },
      ])} />
      <main className="discovery-page exam-page">
        <ExamOverview exam={summary} />
      </main>
    </div>
  );
}
