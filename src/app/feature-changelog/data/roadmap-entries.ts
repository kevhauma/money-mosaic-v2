export type RoadmapEntry = {
  readonly ticketId: string;
  readonly title: string;
  readonly area: string;
  /**
   * True for a topic-level entry summarizing a whole not-yet-ticketed (or not-yet-broken-down)
   * area/idea, rather than one specific open ticket — `ticketId` then holds a short `topic-*`
   * slug instead of a real `TICKET-*` id. Not matched/removed by `work-ticket`'s Step 6.5 (there's
   * no single ticket shipping it); replace manually with granular per-ticket entries once that
   * version actually gets ticketed via `story-ticket`.
   */
  readonly isTopic?: boolean;
};

/**
 * Hand-maintained (TICKET-PUB-05) — an entry is added by the `story-ticket` skill when a ticket is
 * created, and removed by the `work-ticket` skill once that ticket ships (its changelog entry
 * replaces it). No `date`/`status` field — these haven't shipped yet, so there's nothing to sort by
 * beyond the order they were added in. See `.claude/skills/roadmap-entry/SKILL.md` for the
 * entry convention.
 */
export const ROADMAP_ENTRIES: readonly RoadmapEntry[] = [
  {
    ticketId: 'topic-food-vouchers',
    title: 'Food voucher support as a special income/expense category',
    area: 'Ideas',
    isTopic: true,
  },
  // The "heatmaps + Sankey + 3D" half of the extra-graphs idea has been ticketed as
  // docs/releases/v2.1_extra_graphs. Its heatmap tickets and the spending mosaic have since shipped (see
  // CHANGELOG_ENTRIES) and are no longer listed here; the two below are still open.
  {
    ticketId: 'TICKET-STAT-31',
    title:
      'The spending heatmap only offers the time views your selected date range is long enough for',
    area: 'Dashboard',
  },
  {
    ticketId: 'TICKET-STAT-32',
    title:
      'Leave categories out of the spending heatmap, so one big fixed cost stops washing it out',
    area: 'Dashboard',
  },
  {
    ticketId: 'topic-chart-builder',
    title: 'Chart builder: create your own custom visualizations from your data',
    area: 'Ideas',
    isTopic: true,
  },
  {
    ticketId: 'topic-multi-device',
    title: 'Two-way sync between multiple devices (desktop, mobile, tablet) via E2E, P2P',
    area: 'Ideas',
    isTopic: true,
  },
  {
    ticketId: 'topic-assets',
    title:
      'Assets: add houses, cars, and other assets to track net worth and depreciation over time',
    area: 'Ideas',
    isTopic: true,
  },
  {
    ticketId: 'TICKET-WRAP-01',
    title: "Year wrapped: your year's money summed up in a handful of highlights",
    area: 'Year Wrapped',
  },
  {
    ticketId: 'TICKET-WRAP-02',
    title:
      "Year wrapped: step through your year's highlights one card at a time, then see them all together",
    area: 'Year Wrapped',
  },
  {
    ticketId: 'TICKET-WRAP-03',
    title:
      'Year wrapped: a Dashboard nudge when your recap is ready, and a permanent link in Settings',
    area: 'Year Wrapped',
  },
  {
    ticketId: 'TICKET-WRAP-04',
    title: 'Year wrapped on the self-hosted server, remembered per account',
    area: 'Year Wrapped',
  },
  {
    ticketId: 'TICKET-STAT-55',
    title: 'Biggest transactions count only your share of joint-account payments',
    area: 'Dashboard',
  },
];
