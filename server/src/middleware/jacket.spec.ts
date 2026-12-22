import express from 'express';
import { describe, expect, it, vi } from 'vitest';

import { startTestServer } from '../app.testing.js';

type Sent = { method: string; route: string; status: number };

/** A stand-in jacket that keeps every event the middleware POSTs to `/e`, and the header it came with. */
const startFakeJacket = async () => {
  const events: Sent[] = [];
  const auth: (string | undefined)[] = [];
  const app = express();
  app.post('/e', express.json(), (req, res) => {
    auth.push(req.headers.authorization);
    events.push(...(req.body as Sent[]));
    res.sendStatus(204);
  });
  return { url: await startTestServer(app), events, auth };
};

describe('middleware: jacket (TICKET-SRV-24)', () => {
  /**
   * Through the real app, because what is at stake is what Express leaves on the request by the time
   * the response finishes: `req.route` survives a handler's error, `req.baseUrl` does not, and a 401
   * from `requireAuth` or a 404 has neither. None of them may fall back to the path.
   */
  it('sends route templates only, never a path, and skips the health check', async () => {
    const jacket = await startFakeJacket();
    vi.stubEnv('JACKET_URL', jacket.url);
    vi.stubEnv('JACKET_TOKEN', 'test-token');
    vi.useFakeTimers({ toFake: ['setInterval'] });
    vi.resetModules(); // the middleware reads its env when it is first imported, as in production
    const { apiFetch, apiJson, signInAs, startTestAppWithDb } = await import('../app.testing.js');
    const { UNKNOWN_ROUTE } = await import('./jacket.js');

    try {
      const app = await startTestAppWithDb();
      const alice = await signInAs(app, 'alice@example.com');
      const category = await apiJson<{ id: number }>(app, '/api/categories', {
        as: alice,
        method: 'POST',
        body: {
          name: 'Rent',
          kind: 'expense',
          color: '#16a34a',
          icon: 'cart',
          archived: false,
          isSystem: false,
        },
      });
      await apiFetch(app, `/api/categories/${category.body.id}?amount=1234.56`, { as: alice });
      await apiFetch(app, '/api/rules/987654', { as: alice }); // a handler's 404
      await apiFetch(app, '/api/transactions/BE68539007547034'); // requireAuth's 401
      await apiFetch(app, '/api/nope/1234.56'); // no route at all
      await fetch(`${app.baseUrl}/mcp`, { method: 'POST' }); // no token
      await apiFetch(app, '/api/health');

      vi.advanceTimersByTime(5000);
      await vi.waitFor(() => expect(jacket.events).toHaveLength(7));

      expect(jacket.events.map(({ method, route, status }) => ({ method, route, status }))).toEqual(
        [
          { method: 'POST', route: '/api/auth/login', status: 200 },
          { method: 'POST', route: '/api/categories/', status: 201 },
          { method: 'GET', route: '/api/categories/:id', status: 200 },
          { method: 'GET', route: UNKNOWN_ROUTE, status: 404 },
          { method: 'GET', route: UNKNOWN_ROUTE, status: 401 },
          { method: 'GET', route: UNKNOWN_ROUTE, status: 404 },
          { method: 'POST', route: UNKNOWN_ROUTE, status: 401 },
        ],
      );
      expect(JSON.stringify(jacket.events)).not.toMatch(/BE685|1234|987654/);
      expect(jacket.auth).toEqual(['Bearer test-token']);
    } finally {
      vi.useRealTimers();
      vi.unstubAllEnvs();
    }
  });
});
