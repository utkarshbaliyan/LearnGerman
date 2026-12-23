import type { Metadata } from "next";
import { SiteHeader } from "@/app/components/site-header";
import { StructuredData } from "@/app/components/structured-data";
import { ExamsCatalog } from "@/app/components/exams-catalog";
import { breadcrumbs, pageMetadata } from "@/app/lib/seo";
import { listExamSummaries } from "@/app/lib/mock-exams/registry";

export const metadata: Metadata = pageMetadata(
  "Goethe A1 & A2 mock exams",
  "Five complete Goethe A1 and A2 mock tests each, with official timers, automatic Reading and Listening scores, and example answers for Writing and Speaking.",
  "/exams",
);

export default function ExamsPage() {
  return (
    <div className="site-shell">
      <SiteHeader active="exams" />
      <StructuredData data={breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Mock exams", path: "/exams" },
      ])} />
      <main className="discovery-page exam-page">
        <ExamsCatalog exams={listExamSummaries()} />
      </main>
    </div>
  );
}
