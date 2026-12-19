import { describe, expect, it } from 'vitest';
import {
  clampDecimal,
  d,
  Decimal,
  formatDecimal,
  isValidDecimal,
  safeDecimal,
  ZERO,
} from '../decimal';

describe('decimal helpers and formatter', () => {
  it('formats values below 1000 cleanly with pt-BR comma', () => {
    expect(formatDecimal(0)).toBe('0');
    expect(formatDecimal(842)).toBe('842');
    expect(formatDecimal(12.4)).toBe('12,4');
    expect(formatDecimal(3.25)).toBe('3,25');
    expect(formatDecimal(999)).toBe('999');
  });

  it('formats short suffixes K..Dc with rollover protection', () => {
    expect(formatDecimal(1250)).toBe('1,25 K');
    expect(formatDecimal(4.8e6)).toBe('4,80 M');
    expect(formatDecimal(9.1e9)).toBe('9,10 B');
    expect(formatDecimal(2.3e12)).toBe('2,30 T');
    expect(formatDecimal(5.4e15)).toBe('5,40 Qa');
    expect(formatDecimal(1.1e18)).toBe('1,10 Qi');
    expect(formatDecimal(3.2e21)).toBe('3,20 Sx');
    expect(formatDecimal(8.0e24)).toBe('8,00 Sp');
    expect(formatDecimal(4.5e27)).toBe('4,50 Oc');
    expect(formatDecimal(2.1e30)).toBe('2,10 No');
    expect(formatDecimal(6.7e33)).toBe('6,70 Dc');
    // Rollover from 999.999 K to 1,00 M
    expect(formatDecimal(999_999)).toBe('1,00 M');
  });

  it('switches automatically to scientific notation at >= 10^36', () => {
    expect(formatDecimal('1.42e36', 'short')).toBe('1,42e36');
    expect(formatDecimal('9.99999e35', 'short')).toBe('1,00e36');
  });

  it('formats scientific and engineering notations with pt-BR comma', () => {
    expect(formatDecimal(1250, 'scientific')).toBe('1,25e3');
    expect(formatDecimal(4.8e6, 'scientific')).toBe('4,80e6');
    expect(formatDecimal('1.23e4', 'engineering')).toBe('12,30e3');
    expect(formatDecimal('9.99999e5', 'engineering')).toBe('1,00e6');
  });

  it('handles astronomical values beyond 1e308 and layer >= 2 safely', () => {
    const huge = new Decimal('1e500');
    expect(isValidDecimal(huge)).toBe(true);
    expect(formatDecimal(huge, 'short')).toBe('1,00e500');
    expect(formatDecimal(huge, 'scientific')).toBe('1,00e500');

    const tetrated = Decimal.fromComponents(1, 2, 10);
    const formatted = formatDecimal(tetrated, 'short');
    expect(formatted).toContain('e');
    expect(formatted).not.toContain('NaN');
    expect(formatted).not.toContain('Infinity');
  });

  it('guards NaN, Infinity, negative numbers and clamps', () => {
    expect(formatDecimal(Number.NaN)).toBe('0');
    expect(formatDecimal(Number.POSITIVE_INFINITY)).toBe('∞');
    expect(formatDecimal(Number.NEGATIVE_INFINITY)).toBe('-∞');
    expect(formatDecimal(-1250)).toBe('-1,25 K');

    expect(safeDecimal(Number.NaN, d(42)).eq(42)).toBe(true);
    expect(safeDecimal(Number.POSITIVE_INFINITY, ZERO).eq(0)).toBe(true);
    expect(clampDecimal(d(5), d(10), d(20)).eq(10)).toBe(true);
    expect(clampDecimal(d(25), d(10), d(20)).eq(20)).toBe(true);
    expect(clampDecimal(d(15), d(10), d(20)).eq(15)).toBe(true);
  });
});
