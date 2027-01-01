// Due dates are plain calendar dates (YYYY-MM-DD), so they are compared as strings.
// Converting them to timestamps would shift them by a day in some time zones.

export const todayIn = (timezone) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());

export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // The round trip rejects dates such as 2026-02-30, which JavaScript would roll over.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// 0 = Sunday
export const weekday = (isoDate) => new Date(`${isoDate}T00:00:00Z`).getUTCDay();

// Weeks run Monday to Sunday. This is the Monday that starts the next week.
export const startOfNextWeek = (isoDate) => addDays(isoDate, ((8 - weekday(isoDate)) % 7) || 7);
