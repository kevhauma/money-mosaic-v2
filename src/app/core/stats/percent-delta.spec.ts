import { percentDelta } from './percent-delta';

describe('percentDelta', () => {
  it('returns the fractional rise over the prior value', () => {
    expect(percentDelta(120, 100)).toBe(0.2);
  });

  it('returns a negative fraction for a fall', () => {
    expect(percentDelta(80, 100)).toBe(-0.2);
  });

  it('divides by the absolute prior, so moving up from a negative prior reads as a rise', () => {
    expect(percentDelta(50, -100)).toBe(1.5);
  });

  it('returns null when the prior is zero, rather than ±Infinity', () => {
    expect(percentDelta(10, 0)).toBeNull();
  });
});
