const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// Parses "YYYY-MM-DD" into a Date at 00:00 UTC, or returns null if it is not a real
// calendar date (so "2027-02-30" and "2027-13-01" are rejected).
export function parseDateOnly(value) {
  if (typeof value !== "string") return null;

  const match = DATE_ONLY_PATTERN.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  const isRealDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  return isRealDate ? date : null;
}

export const startOfTodayUtc = () => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
};

export const addDaysUtc = (date, days) =>
  new Date(date.getTime() + days * DAY_MS);

// True when the date is later than today (UTC): "today" itself is not enough.
export const isAfterToday = (date) =>
  date.getTime() > startOfTodayUtc().getTime();
