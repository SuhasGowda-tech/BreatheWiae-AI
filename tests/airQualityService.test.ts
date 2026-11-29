import { describe, it, expect } from 'vitest';

import {
  AirQualityUpstreamError,
  formatCoordinatesLabel,
  checkRateLimit,
} from '../server/airQualityService';

describe('BreatheWise AI - Air Quality Service Tests', () => {
  describe('Coordinate Formatting', () => {
    it('formats positive coordinates correctly', () => {
      expect(formatCoordinatesLabel(12.9716, 77.5946))
        .toBe('12.9716° N, 77.5946° E');
    });

    it('formats negative coordinates correctly', () => {
      expect(formatCoordinatesLabel(-12.5, -77.5))
        .toBe('12.5000° S, 77.5000° W');
    });
  });

  describe('Upstream Error Handling', () => {
    it('creates an upstream error with default values', () => {
      const error = new AirQualityUpstreamError('Service unavailable');

      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe('AirQualityUpstreamError');
      expect(error.status).toBe(503);
      expect(error.code).toBe('UPSTREAM_UNAVAILABLE');
    });

    it('preserves custom error status and code', () => {
      const error = new AirQualityUpstreamError(
        'Invalid upstream response',
        502,
        'BAD_GATEWAY'
      );

      expect(error.status).toBe(502);
      expect(error.code).toBe('BAD_GATEWAY');
    });
  });

  describe('Request Rate Limiting', () => {
    it('allows a normal first request', () => {
      const result = checkRateLimit(
        'test-client-normal',
        'test-location-normal',
        false
      );

      expect(result.allowed).toBe(true);
    });

    it('blocks requests after the rate limit is reached', () => {
      const clientIp = 'test-client-limit';
      const cacheKey = 'test-location-limit';

      for (let i = 0; i < 45; i++) {
        checkRateLimit(clientIp, cacheKey, false);
      }

      const result = checkRateLimit(clientIp, cacheKey, false);

      expect(result.allowed).toBe(false);
      expect(result.retryAfterSeconds).toBeGreaterThan(0);
    });

    it('blocks repeated manual refreshes during cooldown', () => {
      const clientIp = 'test-client-cooldown';
      const cacheKey = 'test-location-cooldown';

      const first = checkRateLimit(clientIp, cacheKey, true);
      const second = checkRateLimit(clientIp, cacheKey, true);

      expect(first.allowed).toBe(true);
      expect(second.allowed).toBe(false);
      expect(second.retryAfterSeconds).toBeGreaterThan(0);
    });
  });
});