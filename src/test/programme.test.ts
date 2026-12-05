import { describe, expect, it } from 'vitest';
import { programmeEndDate, todayInDubai, workingDaysRemaining } from '@/lib/programme';

describe('configured programme countdown', () => {
  it('ends 90 calendar days after the actual start date', () => {
    expect(programmeEndDate('2026-11-23')).toBe('2027-02-21');
    expect(programmeEndDate('2026-12-04')).toBe('2027-03-04');
  });
  it('uses Dubai calendar dates across the UTC midnight boundary', () => {
    expect(todayInDubai(new Date('2026-12-03T20:00:00Z'))).toBe('2026-12-04');
    expect(todayInDubai(new Date('2026-12-03T19:59:59Z'))).toBe('2026-12-03');
  });
  it('counts Monday to Friday inclusive and reaches zero after the configured end', () => {
    expect(workingDaysRemaining('2026-12-04', programmeEndDate('2026-12-04'))).toBe(65);
    expect(workingDaysRemaining('2027-03-05', programmeEndDate('2026-12-04'))).toBe(0);
    expect(workingDaysRemaining('2027-03-04', programmeEndDate('2026-12-04'))).toBe(1);
  });
});