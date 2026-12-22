# TICKET-SRV-24 — Usage tracking with jacket

- **Area:** Server
- **Released in:** _unreleased_
- **Type:** Feature
- **Traceability:** jacket's DESIGN.md § Integration, jacket ticket INT-3

## User story

As the owner, I want money-mosaic to report page views and API calls to my self-hosted tracker (jacket), so I see
how it is used, without any transaction data leaving the app.

## Description

One script tag for page views and jacket's Express middleware snippet for API calls, both switched on by
`JACKET_URL`, so dev and a fresh checkout send nothing. The snippet sends route templates, never paths: a path can
carry an IBAN, an amount or an id.

## Current situation (as-is)

- [index.html](../../../src/index.html) has no tracking; in production the server sends it from the SPA fallback in
  [static-site.ts](../../../server/src/http/static-site.ts) (`mountStaticSite`).
- [app.ts](../../../server/src/app.ts) mounts the `/api` routers (most behind `requireAuth`) and `/mcp`; the only
  health check is `GET /api/health` ([health.ts](../../../server/src/routes/health.ts)).

## Desired result (to-be)

- `mountStaticSite` adds `<script defer src="$JACKET_URL/s.js"></script>` before `</head>` when `JACKET_URL` is set.
  The server only serves the build in production, so dev (`ng serve`) never gets the tag, and no domain is
  hardcoded in the build.
- [middleware/jacket.ts](../../../server/src/middleware/jacket.ts): a copy of jacket's README Express snippet,
  mounted on `/api` and `/mcp` before every router. Static files and page loads are not API calls.
- One change to the copy: the README falls back to the raw path when no route template is known. This copy sends
  `/(unknown)` instead. That covers a 404, a 401 from `requireAuth` or the MCP token check, and an error a handler
  passes on (Express resets `req.baseUrl` on the way out, leaving `req.route` without its mount path).
- `/mcp` calls are recorded: all of them are `POST /mcp/`, and the tool name and arguments are in the body, which is
  never read.
- `JACKET_URL`, `JACKET_TOKEN` in `/etc/money-mosaic-server.env` ([deploy guide](../deploy/README.md)) and in the
  [server README](../../../server/README.md) env table; a `money-mosaic` entry (origin `http://<server>:4300` + token)
  in jacket's `sites.json`.

## Acceptance criteria

- [ ] From a LAN device, `https://jacket.domain.com/s.js` loads (hairpin NAT check). If it does not, the backend uses
      `JACKET_URL=http://<lan-ip>:8101` (jacket INT-3). Left for the deploy.
- [ ] A page view in production adds a `page` row for `money-mosaic`. Left for the deploy. (Locally the served
      document carries the tag: `static-site.spec.ts` → "adds the page-view script to the document when JACKET_URL is
      set"; unset, every other case there gets the file byte for byte.)
- [x] An API call adds an `api` row. (Local jacket on 18311, the real `createApp` with `JACKET_URL` set: `events` got
      `/api/auth/login` 200, `/api/categories/` 200, `/api/categories/:id` 200, and `/(unknown)` for a 404 by a
      handler, a 404 with no route, and a 401 from `requireAuth`.)
- [x] Health checks are not recorded. (`GET /api/health` in the same run and in `jacket.spec.ts` added no row.)
- [x] Transaction data never leaves the app: only route templates, never paths. (`jacket.spec.ts` → "sends route
      templates only, never a path, and skips the health check": `/api/transactions/BE68539007547034` (401),
      `/api/nope/1234.56`, `/api/rules/987654` and `?amount=1234.56` send no part of the path. With the README's
      raw-path fallback put back, the same spec fails on `/api/transactions/BE68539007547034`.)
- [x] `npm --prefix server run lint`, `typecheck` and `npm run test:server` pass. (42 files / 541 tests. `ng lint`,
      `ng test` (4376) and `ng build --configuration development` also green; nothing in `src/` changed.)
- [x] Verified via the fallow skill and coding-conventions skill. (Both fallow gates, `dead-code --baseline` and
      `health --complexity`, exit 0. Specs sit next to their source; the snippet stays a copy, so no config plumbing.)

## Notes

- The snippet is copy-pasted, not a package: jacket's README is its source. Keep the two in step, apart from the
  `/(unknown)` fallback above.
- `/index.html` asked for by name is a plain static file and has no tag; the app never links to it.
- If `JACKET_URL` has to be the LAN address because hairpin NAT fails, the script tag points there too, so LAN page
  views keep working as long as jacket's public port is bound on the LAN IP.
