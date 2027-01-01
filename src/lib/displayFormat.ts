const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Format an ISO date "YYYY-MM-DD" as "11 Jul 2016".
 * Returns the original string unchanged if not in strict ISO format.
 */
export function formatDisplayDate(isoDate: string): string {
  const match = ISO_RE.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = MONTH_SHORT[monthIdx];
  if (!monthName || day < 1 || day > 31) return isoDate;
  return `${day} ${monthName} ${year}`;
}

/**
 * Replace any strict ISO dates ("YYYY-MM-DD") inside user-facing prose with
 * "11 Jul 2016" formatting, without modifying underlying model text.
 */
export function formatIsoDatesInText(text: string): string {
  return text.replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (match) => formatDisplayDate(match));
}

/**
 * Simple singular/plural helper to avoid awkward "note(s)" or "year(s)" strings.
 */
export function pluralize(count: number, singular: string, plural?: string): string {
  const word = count === 1 ? singular : (plural ?? `${singular}s`);
  return `${count} ${word}`;
}
