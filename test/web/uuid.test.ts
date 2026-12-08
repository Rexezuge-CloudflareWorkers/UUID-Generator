import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatUuid, readDashesPreference, writeDashesPreference } from '../../apps/web/src/lib/uuid';

/**
 * The SPA's pure display helper and its one persisted preference. No DOM and
 * no React: the format is a function of the value and the toggle.
 */

const STORAGE_KEY = 'uuid-generator:include-dashes';
const DASHED = '550e8400-e29b-41d4-a716-446655440000';

describe('formatUuid', () => {
  it('keeps the dashes when asked', () => {
    expect(formatUuid(DASHED, 'dashed')).toBe(DASHED);
  });

  it('strips every dash when asked', () => {
    expect(formatUuid(DASHED, 'dashless')).toBe('550e8400e29b41d4a716446655440000');
  });
});

describe('the dashes preference', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('defaults to on', () => {
    expect(readDashesPreference()).toBe(true);
  });

  it('round-trips what was written', () => {
    writeDashesPreference(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('false');
    expect(readDashesPreference()).toBe(false);

    writeDashesPreference(true);
    expect(readDashesPreference()).toBe(true);
  });

  it('ignores a value it did not write', () => {
    localStorage.setItem(STORAGE_KEY, 'maybe');
    expect(readDashesPreference()).toBe(true);
  });

  it('falls back to the default when storage refuses to read', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });

    expect(readDashesPreference()).toBe(true);

    getItem.mockRestore();
  });

  it('swallows a storage that refuses to write', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });

    expect(() => writeDashesPreference(false)).not.toThrow();

    setItem.mockRestore();
  });
});
