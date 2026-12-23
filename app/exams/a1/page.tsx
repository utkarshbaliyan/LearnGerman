import { ExamLevelGuide, examLevelMetadata } from '../level-guide';

export const metadata = examLevelMetadata('A1');
export default function A1MockExam() { return <ExamLevelGuide level="A1" />; }
