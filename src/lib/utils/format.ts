import { brand } from '@/config/brand';
import { formatMoney } from './money';

/** 45 -> "45 min", 360 -> "6 h", 270 -> "4 h 30 min" */
export function formatMinutes(total: number): string {
  const minutes = Math.max(0, Math.round(total));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function formatSeconds(seconds: number): string {
  if (seconds < 60) return '< 1 min';
  return formatMinutes(Math.round(seconds / 60));
}

/** Plan length in words: 30 -> "30 days", 7 -> "1 week", 365 -> "1 year". */
export function formatPlanLength(days: number): string {
  if (days === 365 || days === 366) return '1 year';
  if (days % 7 === 0 && days <= 28) return days === 7 ? '1 week' : `${days / 7} weeks`;
  return days === 1 ? '1 day' : `${days} days`;
}

/** "per 30 days", "per year" */
export function formatPerLength(days: number): string {
  const len = formatPlanLength(days);
  return len.startsWith('1 ') ? `per ${len.slice(2)}` : `per ${len}`;
}

export function formatPrice(minor: number, currency: string): string {
  return formatMoney(minor, currency, 'en');
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: brand.timeZone });

/** "7 December 2026", in the school's time zone */
export function formatDate(value: string | Date): string {
  return dateFormatter.format(typeof value === 'string' ? new Date(value) : value);
}

export function pluralize(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
