import type { Metadata } from "next";
import { SiteHeader } from "@/app/components/site-header";
import { ExamWorkspace } from "@/app/components/exam-workspace";
import { PRIVATE_PAGE_METADATA } from "@/app/lib/seo";

export const metadata: Metadata = {
  title: "Mock exam attempt | LeseLaut",
  ...PRIVATE_PAGE_METADATA,
};

type Props = { params: Promise<{ attemptId: string }> };

export default async function ExamAttemptPage({ params }: Props) {
  const { attemptId } = await params;
  return (
    <div className="site-shell">
      <SiteHeader active="exams" />
      <main className="discovery-page exam-page exam-workspace-page">
        <ExamWorkspace key={attemptId} attemptId={attemptId} />
      </main>
    </div>
  );
}
