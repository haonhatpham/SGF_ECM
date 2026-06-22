import { parseDurationMs } from '../duration.util';

describe('parseDurationMs', () => {
  it.each([
    ['7d', 7 * 24 * 60 * 60 * 1000],
    ['15m', 15 * 60 * 1000],
    ['30s', 30 * 1000],
    ['2h', 2 * 60 * 60 * 1000],
    ['100ms', 100],
    ['500', 500],
  ])('parses "%s" to %d ms', (input, expected) => {
    expect(parseDurationMs(input)).toBe(expected);
  });

  it('trims surrounding whitespace', () => {
    expect(parseDurationMs('  7d ')).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it.each(['', '7x', 'abc', '-1d', '7.5d'])(
    'throws on invalid duration "%s"',
    (input) => {
      expect(() => parseDurationMs(input)).toThrow('Invalid duration string');
    },
  );
});
