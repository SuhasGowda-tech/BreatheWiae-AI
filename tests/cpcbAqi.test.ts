import { describe, it, expect } from 'vitest';

import {
  calculatePollutantSubIndex,
  calculateCpcbAqi,
  normalizePollutantConcentration,
  validateObservationTimestamp,
  getCpcbCategoryColorHex,
} from '../src/utils/cpcbAqi';

describe('BreatheWise AI - CPCB AQI Tests', () => {
  describe('Pollutant Sub-Index', () => {
    it('calculates PM2.5 AQI at zero concentration', () => {
      expect(calculatePollutantSubIndex('pm25', 0)).toBe(0);
    });

    it('calculates PM2.5 AQI at a breakpoint', () => {
      expect(calculatePollutantSubIndex('pm25', 30)).toBe(50);
    });

    it('caps AQI at 500 above the highest breakpoint', () => {
      expect(calculatePollutantSubIndex('pm25', 500)).toBe(500);
    });

    it('rejects invalid pollutant concentrations', () => {
      expect(calculatePollutantSubIndex('pm25', -1)).toBeNull();
      expect(calculatePollutantSubIndex('pm25', NaN)).toBeNull();
      expect(calculatePollutantSubIndex('pm25', Infinity)).toBeNull();
      expect(calculatePollutantSubIndex('pm25', null)).toBeNull();
      expect(calculatePollutantSubIndex('pm25', undefined)).toBeNull();
    });
  });

  describe('Overall CPCB AQI', () => {
    it('calculates AQI with three valid pollutants including PM2.5', () => {
      const result = calculateCpcbAqi({
        pm25: 30,
        no2: 40,
        so2: 40,
      });

      expect(result.aqi).toBe(50);
      expect(result.validPollutantCount).toBe(3);
      expect(result.hasParticulate).toBe(true);
      expect(result.isSufficient).toBe(true);
    });

    it('rejects AQI calculation with fewer than three pollutants', () => {
      const result = calculateCpcbAqi({
        pm25: 30,
        no2: 40,
      });

      expect(result.aqi).toBeNull();
      expect(result.isSufficient).toBe(false);
    });

    it('requires at least one particulate pollutant', () => {
      const result = calculateCpcbAqi({
        no2: 40,
        so2: 40,
        o3: 50,
      });

      expect(result.aqi).toBeNull();
      expect(result.hasParticulate).toBe(false);
    });
  });

  describe('Pollutant Normalization', () => {
    it('normalizes PM2.5 concentration to one decimal place', () => {
      expect(normalizePollutantConcentration('pm25', 12.34))
        .toBe(12.3);
    });

    it('rejects negative concentrations', () => {
      expect(normalizePollutantConcentration('pm25', -10))
        .toBeNull();
    });
  });

  describe('Observation Timestamp Validation', () => {
    it('accepts a valid observation timestamp', () => {
      const now = Date.parse('2026-11-30T10:00:00Z');

      const result = validateObservationTimestamp(
        '2026-11-30T09:30:00Z',
        { nowMs: now }
      );

      expect(result.valid).toBe(true);
    });

    it('rejects an invalid timestamp', () => {
      const result = validateObservationTimestamp('invalid-date');

      expect(result.valid).toBe(false);
      expect(result.epochMs).toBeNull();
    });
  });

  describe('AQI Category Colors', () => {
    it('returns the expected color for good AQI', () => {
      expect(getCpcbCategoryColorHex(25)).toBe('#22c55e');
    });

    it('returns the unavailable color for missing AQI', () => {
      expect(getCpcbCategoryColorHex(null)).toBe('#64748b');
    });
  });
});