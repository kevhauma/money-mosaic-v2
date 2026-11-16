import { describe, expect, it } from 'vitest';

import { apiFetch, apiJson, type TestApp, type TestSession } from '../app.testing.js';
import { startTwoUserApp } from './samples.testing.js';

/**
 * `PATCH /api/accounts/sort-order` and `PATCH /api/categories/sort-order` (TICKET-NG-20) — the
 * handler `goals.spec.ts` covers for goals, mounted on the two lists reordered with arrows. Each
 * user's seeded fixtures supply one account and one category.
 */

const ROUTES = [
  { path: '/api/accounts', fixture: 'accountId' },
  { path: '/api/categories', fixture: 'categoryId' },
] as const;

describe.each(ROUTES)('PATCH $path/sort-order', ({ path, fixture }) => {
  const sortOrderOf = async (app: TestApp, as: TestSession, id: number) =>
    (await apiJson<{ sortOrder?: number }>(app, `${path}/${id}`, { as })).body.sortOrder;

  const reorder = (app: TestApp, as: TestSession, body: unknown) =>
    apiFetch(app, `${path}/sort-order`, { as, method: 'PATCH', body });

  it('applies the order', async () => {
    const { app, alice } = await startTwoUserApp();
    const mine = alice.fixtures[fixture];

    expect((await reorder(app, alice.session, [{ id: mine, sortOrder: 5 }])).status).toBe(204);
    expect(await sortOrderOf(app, alice.session, mine)).toBe(5);
  });

  it('answers 404 and applies none of it when one row belongs to another user', async () => {
    const { app, alice, bob } = await startTwoUserApp();
    const mine = alice.fixtures[fixture];
    const theirs = bob.fixtures[fixture];
    const before = [
      await sortOrderOf(app, alice.session, mine),
      await sortOrderOf(app, bob.session, theirs),
    ];

    const response = await reorder(app, alice.session, [
      { id: mine, sortOrder: 7 },
      { id: theirs, sortOrder: 8 },
    ]);

    expect(response.status).toBe(404);
    expect([
      await sortOrderOf(app, alice.session, mine),
      await sortOrderOf(app, bob.session, theirs),
    ]).toEqual(before);
  });

  it('answers 400 for a non-integer sortOrder and writes nothing', async () => {
    const { app, alice } = await startTwoUserApp();
    const mine = alice.fixtures[fixture];
    const before = await sortOrderOf(app, alice.session, mine);

    const response = await reorder(app, alice.session, [
      { id: mine, sortOrder: 3 },
      { id: mine, sortOrder: 1.5 },
    ]);

    expect(response.status).toBe(400);
    expect(await sortOrderOf(app, alice.session, mine)).toBe(before);
  });
});
