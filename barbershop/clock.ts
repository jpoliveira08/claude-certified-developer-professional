// Fake clock. "Now" is a naive shop-local string 'YYYY-MM-DD HH:mm', stored in settings.
import { getSetting, setSetting } from './db.ts';

export function getNow(): string {
  return getSetting('clock_now', '2026-12-07 10:00');
}

export function setNow(ts: string): void {
  setSetting('clock_now', ts);
}

export function advanceClock(days: number, hours: number): string {
  const next = addMinutes(getNow(), Math.round((days * 24 + hours) * 60));
  setNow(next);
  return next;
}

export function addMinutes(ts: string, minutes: number): string {
  const d = new Date(`${ts.replace(' ', 'T')}:00Z`);
  d.setUTCMinutes(d.getUTCMinutes() + minutes);
  return d.toISOString().slice(0, 16).replace('T', ' ');
}

export const dayOf = (ts: string): string => ts.slice(0, 10);
export const hhmmOf = (ts: string): string => ts.slice(11, 16);

// 0 = Sunday
export function weekdayIndex(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}
