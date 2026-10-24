export interface Session {
  id: string;
  /** ISO 8601 string of when the recording was made. */
  createdAt: string;
  /** Human readable title, e.g. "会议记录 2026-10-24 14:30". */
  title: string;
  /** Recording length in seconds. */
  durationSec: number;
  /** Full transcript text (paragraphs separated by newlines). */
  transcript: string;
}
