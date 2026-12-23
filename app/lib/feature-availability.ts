// Re-enable only after the owner resumes Active Learning and its cost controls.
// The production provider gate must also be enabled separately at that time.
export const ACTIVE_LEARNING_ENABLED = false;

// Publicly live: /video-course is featured in nav, homepage, and sitemap.xml.
export const VIDEO_COURSE_PUBLIC = true;

// AI marking and transcription in mock exams. While this is off the server
// rejects those actions before any quota or provider use, recordings stay in
// the browser, and learners get example answers and self-check lists instead.
export const EXAM_AI_ENABLED: boolean = false;
