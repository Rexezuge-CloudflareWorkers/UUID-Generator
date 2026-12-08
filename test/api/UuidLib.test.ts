import { describe, expect, it } from 'vitest';
import { generateUUIDs, getRandomUUID } from '@uuid-generator/api/lib/uuid';

/**
 * The pure generation path. No fake clock and no worker: the v4 shape and the
 * first-character constraints are properties of the generator itself.
 */

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('getRandomUUID', () => {
  it('generates a v4 UUID with dashes by default', () => {
    const uuid = getRandomUUID(false, false, false);

    expect(uuid).toMatch(UUID_V4);
    expect(uuid).toContain('-');
  });

  it('can remove the dashes', () => {
    const uuid = getRandomUUID(false, false, true);

    expect(uuid).not.toContain('-');
    expect(uuid).toHaveLength(32);
    expect(uuid).toMatch(/^[0-9a-f]{32}$/);
  });

  it('rejects UUIDs whose first character is not a letter when asked', () => {
    for (let index = 0; index < 20; index += 1) {
      expect(getRandomUUID(true, false, false)).toMatch(/^[A-Za-z][0-9a-f-]+$/);
    }
  });

  it('rejects UUIDs whose first character is not a digit when asked', () => {
    for (let index = 0; index < 20; index += 1) {
      expect(getRandomUUID(false, true, false)).toMatch(/^\d[0-9a-f-]+$/);
    }
  });
});

describe('generateUUIDs', () => {
  it('generates the requested number of UUIDs', () => {
    const uuids = generateUUIDs(3, false, false);

    expect(uuids).toHaveLength(3);
    for (const uuid of uuids) {
      expect(uuid).toMatch(UUID_V4);
    }
  });

  it('returns an empty array for a zero count', () => {
    expect(generateUUIDs(0, false, false)).toEqual([]);
  });

  it('applies the letter constraint to every entry', () => {
    expect(generateUUIDs(5, true, false)).toHaveLength(5);
    for (const uuid of generateUUIDs(5, true, false)) {
      expect(uuid).toMatch(/^[A-Z]/i);
    }
  });

  it('applies the number constraint to every entry', () => {
    expect(generateUUIDs(5, false, true)).toHaveLength(5);
    for (const uuid of generateUUIDs(5, false, true)) {
      expect(uuid).toMatch(/^\d/);
    }
  });
});
