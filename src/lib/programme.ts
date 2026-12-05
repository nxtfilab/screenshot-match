// Programme arithmetic shared by the dashboard and reports. Dates are plain YYYY-MM-DD strings.

/** The requested programme end is 90 calendar days after the configured start. */
export function programmeEndDate(startDate: string): string {
  const end = new Date(`${startDate}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 90);
  return end.toISOString().slice(0, 10);
}

/** Today's date in the programme's timezone (Dubai). */
export function todayInDubai(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai" }).format(now);
}

/** Monday–Friday days from `from` to `end`, both inclusive. 0 once the end date has passed. */
export function workingDaysRemaining(from: string, end: string): number {
  const cursor = new Date(`${from}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  let n = 0;
  while (cursor <= last) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) n += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return n;
}

/** Share of non-deleted tasks that are done, as a whole percentage. null when there are no tasks. */
export function completionPct(tasks: readonly { status: string }[]): number | null {
  if (tasks.length === 0) return null;
  return Math.round((tasks.filter((t) => t.status === "done").length / tasks.length) * 100);
}

/** True when a task is past its due date and not done. */
export function isOverdue(task: { status: string; due_date: string | null }, today: string): boolean {
  return task.status !== "done" && task.due_date !== null && task.due_date < today;
}
