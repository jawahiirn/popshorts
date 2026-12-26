import type { videos } from "@popshorts/db";
import type { VideoView } from "@popshorts/ui";

type VideoRow = typeof videos.$inferSelect;

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "just now", "today", "yesterday" or "22 December". */
export function dateLabel(date: Date, now: Date = new Date()): string {
  const minutes = (now.getTime() - date.getTime()) / 60_000;
  if (minutes < 2) return "just now";
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (sameDay(date, now)) return "today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return "yesterday";
  return `${date.getDate()} ${months[date.getMonth()]}`;
}

/** A video in the library: no scenes needed. */
export function libraryView(row: VideoRow): VideoView {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind as VideoView["kind"],
    style: row.style as VideoView["style"],
    seconds: row.seconds,
    status: row.status,
    createdLabel: dateLabel(row.createdAt),
    scenes: [],
    steps: [],
  };
}
