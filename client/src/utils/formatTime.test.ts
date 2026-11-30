import { describe, expect, it } from 'vitest';
import { formatTime } from './formatTime';

describe('formatTime (FR 4.9)', () => {
  it('pads hours and minutes to two digits', () => {
    expect(formatTime(new Date(2026, 10, 30, 9, 5))).toBe('09:05');
  });

  it('uses 24-hour time', () => {
    expect(formatTime(new Date(2026, 10, 30, 14, 30))).toBe('14:30');
    expect(formatTime(new Date(2026, 10, 30, 0, 0))).toBe('00:00');
    expect(formatTime(new Date(2026, 10, 30, 23, 59))).toBe('23:59');
  });

  it('ignores seconds', () => {
    expect(formatTime(new Date(2026, 10, 30, 12, 7, 59))).toBe('12:07');
  });
});
