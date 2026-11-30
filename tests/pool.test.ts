// @ts-nocheck - partial fixtures ported from the original JS suite
import { test } from 'vitest'
import { poolMap as map } from '../src/lib/pool'
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('preserves input order despite out-of-order completion', async () => {
    // Out-of-order completion (earlier items take longer) must not scramble result order.
    const items = [0, 1, 2, 3, 4];
    const delays = [50, 40, 30, 20, 10]; // item 4 finishes first, item 0 finishes last
    const out = await map(items, 5, async (item, i) => {
      await sleep(delays[i]);
      return item * 2;
    });
    if (JSON.stringify(out) !== JSON.stringify([0, 2, 4, 6, 8])) throw new Error('order not preserved: ' + JSON.stringify(out));
})

test('never runs more than `concurrency` workers simultaneously', async () => {
    // No more than `concurrency` workers run at once.
    const items = Array.from({ length: 9 }, (_, i) => i);
    let live = 0, max = 0;
    const out = await map(items, 3, async item => {
      live++;
      max = Math.max(max, live);
      await sleep(15);
      live--;
      return item;
    });
    if (max > 3) throw new Error('exceeded concurrency limit: max was ' + max);
    if (max < 3) throw new Error('never reached full concurrency: max was ' + max);
    if (JSON.stringify(out) !== JSON.stringify(items)) throw new Error('results wrong: ' + JSON.stringify(out));
})

test('a throwing worker rejects the map', async () => {
    // A throwing worker rejects the whole map.
    const items = [1, 2, 3];
    let threw = false;
    try {
      await map(items, 3, async item => {
        if (item === 2) throw new Error('boom');
        await sleep(5);
        return item;
      });
    } catch (e) {
      threw = e.message === 'boom';
    }
    if (!threw) throw new Error('expected map to reject with worker error');
})

test('empty input resolves to []', async () => {
    // Empty input resolves to [].
    const out = await map([], 6, async () => { throw new Error('should never be called'); });
    if (JSON.stringify(out) !== '[]') throw new Error('expected empty array, got ' + JSON.stringify(out));
})

test('concurrency clamped to [1, items.length]', async () => {
    // concurrency is clamped to at least 1 and at most items.length.
    const items = [1, 2];
    let live = 0, max = 0;
    await map(items, 0, async item => {
      live++; max = Math.max(max, live);
      await sleep(5);
      live--;
      return item;
    });
    if (max < 1) throw new Error('concurrency should be clamped to at least 1');
    const items2 = [1, 2, 3];
    live = 0; max = 0;
    await map(items2, 99, async item => {
      live++; max = Math.max(max, live);
      await sleep(5);
      live--;
      return item;
    });
    if (max > items2.length) throw new Error('concurrency should be clamped to at most items.length, got max ' + max);
})
