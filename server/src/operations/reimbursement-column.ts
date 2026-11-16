import { httpError } from '../http/errors.js';
import { toId } from '../http/validate.js';
import type { DeriveColumns } from '../routes/entity-router.js';

/**
 * `attributionOverride.reimbursementTransferId`, kept in a column of its own so the lookup behind
 * `getByReimbursementTransferId` is an index seek rather than a scan of a JSON column (the index
 * Dexie has carried since TICKET-PERF-03). It is not a field of `Transaction` — the client sends
 * and reads the nested object — so the server writes it and hides it, and a body naming it is
 * rejected like any other unknown field.
 *
 * Lives in `operations/` (TICKET-SRV-19) because the transfer cleanup clears it too, and an
 * operation should not import a route module.
 */
export const DERIVED_COLUMNS = ['reimbursementTransferId'] as const;

type AttributionOverride = { reimbursementTransferId?: number } | null;

/**
 * Shared by every write path for transactions — the entity router, the import commit, the data
 * import, linking and the cleanup — because a row written through any of them must land with the
 * same extracted column, or `getByReimbursementTransferId` would miss it.
 */
export const deriveReimbursementTransferId: DeriveColumns = (values) => {
  // Only when the override itself is being written: a patch that leaves it alone must leave the
  // extracted copy alone too, or every unrelated patch would blank it.
  if (!('attributionOverride' in values)) return {};

  const override = values['attributionOverride'] as AttributionOverride;
  const raw = override?.reimbursementTransferId;
  if (raw === undefined || raw === null) return { reimbursementTransferId: null };

  // This column is written by the server, so it never passes through `parseEntityBody` — and
  // SQLite's INTEGER affinity keeps an unconvertible value as TEXT rather than rejecting it, which
  // would permanently break the index seek this column exists for. So it is checked here, with the
  // same "names the field" 400 the rest of the body gets.
  const id = toId(raw);
  if (id === undefined)
    throw httpError(
      400,
      'Invalid value for "attributionOverride.reimbursementTransferId": expected a positive integer',
    );

  return { reimbursementTransferId: id };
};
