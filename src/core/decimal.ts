import Decimal, { type DecimalSource } from 'break_eternity.js';

export { Decimal, type DecimalSource };

export type NumberNotation = 'short' | 'scientific' | 'engineering';

export const ZERO = new Decimal(0);
export const ONE = new Decimal(1);
export const TEN = new Decimal(10);
export const HUNDRED = new Decimal(100);
export const THOUSAND = new Decimal(1000);

const SHORT_SUFFIXES = [
  '',
  'K',
  'M',
  'B',
  'T',
  'Qa',
  'Qi',
  'Sx',
  'Sp',
  'Oc',
  'No',
  'Dc',
] as const;

export function d(value: DecimalSource): Decimal {
  return value instanceof Decimal ? value : new Decimal(value);
}

export function isValidDecimal(value: Decimal): boolean {
  return !value.isNan() && value.isFinite();
}

export function safeDecimal(value: DecimalSource, fallback: Decimal = ZERO): Decimal {
  const converted = d(value);
  return isValidDecimal(converted) ? converted : fallback;
}

export function minDecimal(a: Decimal, b: Decimal): Decimal {
  return a.lte(b) ? a : b;
}

export function maxDecimal(a: Decimal, b: Decimal): Decimal {
  return a.gte(b) ? a : b;
}

export function clampDecimal(value: Decimal, min: Decimal, max: Decimal): Decimal {
  if (value.lt(min)) {
    return min;
  }
  if (value.gt(max)) {
    return max;
  }
  return value;
}

function toPtBr(formatted: string): string {
  return formatted.replace('.', ',');
}

export function formatDecimal(
  value: DecimalSource,
  notation: NumberNotation = 'short',
  decimals = 2,
): string {
  const dec = d(value);

  if (dec.isNan()) {
    return '0';
  }
  if (!dec.isFinite()) {
    return dec.sign < 0 ? '-∞' : '∞';
  }
  if (dec.eq(0)) {
    return '0';
  }
  if (dec.sign < 0) {
    return `-${formatDecimal(dec.abs(), notation, decimals)}`;
  }

  const absVal = dec;

  if (absVal.lt(THOUSAND)) {
    const n = absVal.toNumber();
    if (Math.abs(n - Math.round(n)) < 1e-6) {
      return Math.round(n).toString();
    }
    if (n < 10) {
      return toPtBr(n.toFixed(decimals));
    }
    if (n < 100) {
      return toPtBr(n.toFixed(1));
    }
    return Math.round(n).toString();
  }

  // Super-large tetration / layer >= 2 guard so JS numbers never overflow.
  if (absVal.layer >= 2) {
    return `e${formatDecimal(absVal.log10(), 'scientific', decimals)}`;
  }

  const log10Val = absVal.log10().toNumber();
  if (!Number.isFinite(log10Val)) {
    return `e${formatDecimal(absVal.log10(), 'scientific', decimals)}`;
  }

  let exp = Math.floor(log10Val);

  if (notation === 'short') {
    let tier = Math.floor(exp / 3);
    let scaled = absVal.div(Decimal.pow(10, tier * 3)).toNumber();

    if (Number(scaled.toFixed(decimals)) >= 1000) {
      tier += 1;
      scaled /= 1000;
    }

    if (tier >= 1 && tier < SHORT_SUFFIXES.length) {
      return `${toPtBr(scaled.toFixed(decimals))} ${SHORT_SUFFIXES[tier]}`;
    }
    // >= 10^36 falls through to clean scientific notation.
  }

  if (notation === 'engineering') {
    let engExp = Math.floor(exp / 3) * 3;
    let scaled = absVal.div(Decimal.pow(10, engExp)).toNumber();

    if (Number(scaled.toFixed(decimals)) >= 1000) {
      engExp += 3;
      scaled /= 1000;
    }

    return `${toPtBr(scaled.toFixed(decimals))}e${engExp}`;
  }

  // Scientific notation (explicit or fallback for >= 10^36).
  let mantissa = absVal.div(Decimal.pow(10, exp)).toNumber();
  if (Number(mantissa.toFixed(decimals)) >= 10) {
    mantissa /= 10;
    exp += 1;
  }

  return `${toPtBr(mantissa.toFixed(decimals))}e${exp}`;
}
