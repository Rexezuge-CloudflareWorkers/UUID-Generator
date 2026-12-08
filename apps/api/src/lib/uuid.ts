/**
 * UUID generation, moved here from the old `uuid-core` package.
 *
 * The Web Crypto v4 generator is the only source of randomness. Constraining
 * the first character is a rejection loop: a UUID's first character is a hex
 * digit, so roughly 6/16 draws are letters and 10/16 are digits. The contract
 * rejects the both-flags combination before this function is reached, which is
 * what keeps the loop from spinning forever.
 */
export function getRandomUUID(startsWithLetter: boolean, startsWithNumber: boolean, removeDashes: boolean): string {
  let uuid: string = crypto.randomUUID();
  while (startsWithLetter && !/^[A-Z]/i.test(uuid)) uuid = crypto.randomUUID();
  while (startsWithNumber && !/^\d/.test(uuid)) uuid = crypto.randomUUID();
  return removeDashes ? uuid.replaceAll('-', '') : uuid;
}

/**
 * Generate `count` UUIDs with the same first-character constraint.
 */
export function generateUUIDs(count: number, startsWithLetter: boolean, startsWithNumber: boolean): string[] {
  const uuids: string[] = [];
  while (uuids.length < count) uuids.push(getRandomUUID(startsWithLetter, startsWithNumber, false));
  return uuids;
}
