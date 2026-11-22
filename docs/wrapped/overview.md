# Year wrapped — ticket index

Every ticket for this area, whichever release shipped it. This file is an **index**: the build order, dependency notes and scope decisions for a given release live in that release's own overview under [docs/releases/](../releases/), linked from each ticket's **Released in** line.

The detailed rules for the whole feature live in **[spec.md](./spec.md)** — read it before working any ticket here.

**4 tickets** — 1 done, 3 open.

- [x] [TICKET-WRAP-01](./tickets/TICKET-WRAP-01-compute-year-wrapped.md) — Compute the year-wrapped cards (spec §2, §5–§8) — independent, ship first · _unreleased_
- [ ] [TICKET-WRAP-02](./tickets/TICKET-WRAP-02-wrapped-page.md) — The `/wrapped` page: stepper, cards and summary (spec §3.3, §4, §7) — needs TICKET-WRAP-01 · _unreleased_
- [ ] [TICKET-WRAP-03](./tickets/TICKET-WRAP-03-banner-and-settings-link.md) — Dashboard banner and Settings link (spec §3.1, §3.2) — needs TICKET-WRAP-02 · _unreleased_
- [ ] [TICKET-WRAP-04](./tickets/TICKET-WRAP-04-port-to-server-branch.md) — Port year wrapped to the server branch (spec §9) — needs TICKET-WRAP-03 · _unreleased_
