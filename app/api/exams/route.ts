import { listExamSummaries } from "@/app/lib/mock-exams/registry";

export const dynamic = "force-dynamic";
const headers = { "cache-control": "public, max-age=0, must-revalidate", "x-content-type-options": "nosniff" };

export async function GET() {
  return Response.json({ exams: listExamSummaries() }, { headers });
}
