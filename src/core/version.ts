/**
 * Challenge links, dailies and replays all rely on the same seed giving the same board everywhere. Raise this when a
 * change to the generator, the shapes or the random numbers moves a mine. `tests/unit/online.test.ts` notices.
 */
export const BOARD_VERSION = 1;
