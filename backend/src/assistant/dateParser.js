import { addDays, isValidDate, weekday } from '../utils/dates.js';

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = `(${MONTHS.join('|')})[a-z]*`;

// Matches every date phrase parseDate understands. Also used to check that a date
// proposed by the LLM has some basis in the user's message.
export const DATE_PHRASE = new RegExp(
  `\\b(\\d{4}-\\d{2}-\\d{2}|today|tomorrow|in \\d+ days?|(?:next |this )?(?:${DAYS.join('|')})|\\d{1,2}(?:st|nd|rd|th)? ${MONTH}|${MONTH} \\d{1,2}(?:st|nd|rd|th)?)\\b`, 'i');

export function parseDate(text, today) {
  const phrase = text.match(DATE_PHRASE)?.[0].toLowerCase();
  if (!phrase) return null;
  if (/^\d{4}-/.test(phrase)) return phrase; // an impossible date is rejected later by validation
  if (phrase === 'today') return today;
  if (phrase === 'tomorrow') return addDays(today, 1);
  if (phrase.startsWith('in ')) return addDays(today, Number(phrase.match(/\d+/)[0]));

  const day = DAYS.findIndex((d) => phrase.endsWith(d));
  if (day >= 0) return addDays(today, ((day - weekday(today) + 7) % 7) || 7); // the next such day

  const month = MONTHS.indexOf(phrase.match(new RegExp(MONTH))[1]) + 1;
  const rest = `-${String(month).padStart(2, '0')}-${phrase.match(/\d+/)[0].padStart(2, '0')}`;
  const thisYear = today.slice(0, 4) + rest;
  // "5 January" said in December means next January.
  return isValidDate(thisYear) && thisYear < today ? Number(today.slice(0, 4)) + 1 + rest : thisYear;
}
