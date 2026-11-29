import { describe, expect, it } from 'vitest';
import {
  slotToMinutes,
  formatEndTime,
  formatAqiDelta,
  formatProvenanceBadge,
} from '../src/utils/aiDailyPlanner';

describe('AiDailyPlanner utility functions', () => {
 describe('slotToMinutes', () => {
  it('converts a time slot into minutes', () => {
    expect(slotToMinutes('08:30')).toBe(510);
  });

  it('handles midnight', () => {
    expect(slotToMinutes('00:00')).toBe(0);
  });

  it('handles missing minutes', () => {
    expect(slotToMinutes('08')).toBe(480);
  });

  it('handles invalid time values safely', () => {
    expect(slotToMinutes('abc:xyz')).toBe(0);
  });
});

describe('formatEndTime', () => {
  it('calculates the activity end time', () => {
    expect(formatEndTime('08:00', 40)).toBe('08:40');
  });

  it('wraps around midnight', () => {
    expect(formatEndTime('23:50', 30)).toBe('00:20');
  });

  it('uses a minimum duration of 10 minutes', () => {
    expect(formatEndTime('08:00', 5)).toBe('08:10');
  });

  it('handles an activity ending exactly at midnight', () => {
    expect(formatEndTime('23:50', 10)).toBe('00:00');
  });
});

  describe('formatAqiDelta', () => {
  it('formats a negative AQI difference', () => {
    expect(formatAqiDelta(-10)).toEqual({
      text: '-10 NAQI',
      toneClass: 'text-emerald-300',
    });
  });

  it('formats a positive AQI difference', () => {
    expect(formatAqiDelta(10)).toEqual({
      text: '+10 NAQI',
      toneClass: 'text-amber-300',
    });
  });

  it('handles unavailable data', () => {
    expect(formatAqiDelta(null).text).toBe('Data Unavailable');
  });

  it('handles zero AQI difference', () => {
    expect(formatAqiDelta(0).text).toBe('0 NAQI (Same Hour)');
  });

  it('handles non-finite AQI values', () => {
    expect(formatAqiDelta(Infinity).text).toBe('Data Unavailable');
  });
});

    
  describe('formatProvenanceBadge', () => {
    it('formats live verified data', () => {
      expect(formatProvenanceBadge('live_verified').label)
        .toBe('Live Verified Data');
    });

    it('formats historical verified data', () => {
      expect(formatProvenanceBadge('historical_verified').label)
        .toBe('Historical Verified Data');
    });

    it('formats demo fallback data', () => {
      expect(formatProvenanceBadge('fallback_demo').label)
        .toBe('Simulated Demo Fallback');
    });
  });
});