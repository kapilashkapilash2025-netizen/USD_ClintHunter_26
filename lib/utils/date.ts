// Lightweight date helpers — replaces date-fns to avoid moduleResolution issues

/** Format a Date or ISO string into a human-readable string.
 *  Accepts the same common format tokens used across this project:
 *  'yyyy-MM-dd', 'MMM d', 'MMM d yyyy', 'MMM d, HH:mm', 'MMM d yyyy, HH:mm'
 */
export function format(date: Date | string, fmt: string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '—';

  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');

  const yyyy = d.getFullYear();
  const MM = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const D = d.getDate();
  const MMM = MONTHS[d.getMonth()];
  const HH = pad(d.getHours());
  const mm = pad(d.getMinutes());

  return fmt
    .replace('yyyy', String(yyyy))
    .replace('MM', MM)
    .replace('MMM', MMM)
    .replace('dd', dd)
    .replace('d', String(D))
    .replace('HH', HH)
    .replace('mm', mm);
}

/** Return today's date as 'yyyy-MM-dd' */
export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Returns true if the date is in the past */
export function isPast(date: Date | string): boolean {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.getTime() < Date.now();
}

/** Start of a given day as Date (midnight) */
export function startOfDay(date: Date | string): Date {
  const d = typeof date === 'string' ? new Date(date) : new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** End of a given day as Date (one ms before midnight of next day) */
export function endOfDay(date: Date | string): Date {
  const d = startOfDay(date);
  return new Date(d.getTime() + 86400000 - 1);
}
