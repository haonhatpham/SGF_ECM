import { STORE_TIMEZONE } from '../constants/store';

// Store-local calendar date as `YYYY-MM-DD`.
// The `en-CA` locale formats dates in ISO `YYYY-MM-DD` order, and `timeZone`
// shifts the instant into the store's wall-clock day. This is what the daily
// queue-number sequence resets on.
export function getStoreDate(at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: STORE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}
