import { computed, type Signal } from '@angular/core';

export type Sortable = { id?: number; sortOrder?: number };

/**
 * Ascending by `sortOrder`; entities without one sort after every entity that has one (stable
 * `id` order as the tie-break), so data seeded before `sortOrder` existed renders unchanged until
 * the user reorders it.
 */
export function compareBySortOrder(a: Sortable, b: Sortable): number {
  if (a.sortOrder != null && b.sortOrder != null) return a.sortOrder - b.sortOrder;
  if (a.sortOrder != null) return -1;
  if (b.sortOrder != null) return 1;
  return (a.id ?? 0) - (b.id ?? 0);
}

/** Wraps an entities signal in a `sortOrder`-sorted computed, for a store's public list aliases. */
export function sortedBySortOrder<T extends Sortable>(items: Signal<readonly T[]>): Signal<T[]> {
  return computed(() => [...items()].sort(compareBySortOrder));
}

/** The `sortOrder` that appends a new entity after every existing one (archived included). */
export function nextSortOrder(items: readonly Sortable[]): number {
  return items.reduce((max, item) => Math.max(max, item.sortOrder ?? -1), -1) + 1;
}

/**
 * Computes the `sortOrder` writes needed to move `id` one slot up/down within `ordered` (already
 * sorted via `compareBySortOrder`). Lazily backfills a concrete `sortOrder` (its current position)
 * onto every entity that doesn't have one yet — the first reorder anywhere in the list "locks in"
 * today's order for entities the fallback rule was silently placing, so a plain value swap between
 * neighbours is all subsequent moves need. When those resolved values are not strictly ascending
 * (a tie, or a backfill colliding with / undercutting a stored value) a swap could write the same
 * number to both rows, so the whole list is renumbered `0, step, 2·step, …` in displayed order
 * with the move applied instead (TICKET-NG-17). Returns `[]` at either boundary or for an unknown
 * id; only rows whose value actually changes are returned.
 *
 * `isVisible` scopes the move to the rows the user can see (TICKET-NG-18): the item swaps places
 * with its nearest *visible* neighbour, and every hidden row keeps its slot. `ordered` stays the
 * full list, so a renumber gives hidden rows fresh values too and nothing ends up tied.
 */
export function computeReorderUpdates<T extends Sortable>(
  ordered: readonly T[],
  id: number,
  direction: 'up' | 'down',
  step = 1,
  isVisible: (item: T) => boolean = () => true,
): { id: number; sortOrder: number }[] {
  const index = ordered.findIndex((item) => item.id === id);
  const visibleIndexes = ordered.flatMap((item, i) => (isVisible(item) ? [i] : []));
  const neighbourIndex =
    direction === 'up'
      ? visibleIndexes.filter((i) => i < index).pop()
      : visibleIndexes.find((i) => i > index);
  if (index === -1 || neighbourIndex === undefined) return [];

  const resolvedOrder = ordered.map((item, i) => item.sortOrder ?? i);
  const strictlyAscending = resolvedOrder.every(
    (value, i) => i === 0 || value > resolvedOrder[i - 1],
  );

  if (!strictlyAscending) {
    const moved = [...ordered];
    [moved[index], moved[neighbourIndex]] = [moved[neighbourIndex], moved[index]];
    return moved
      .map((item, i) => ({ item, sortOrder: i * step }))
      .filter(({ item, sortOrder }) => item.sortOrder !== sortOrder)
      .map(({ item, sortOrder }) => ({ id: item.id!, sortOrder }));
  }

  const updates = new Map<number, number>();
  ordered.forEach((item, i) => {
    if (item.sortOrder == null) updates.set(item.id!, resolvedOrder[i]);
  });
  updates.set(ordered[index].id!, resolvedOrder[neighbourIndex]);
  updates.set(ordered[neighbourIndex].id!, resolvedOrder[index]);

  return [...updates.entries()].map(([updateId, sortOrder]) => ({ id: updateId, sortOrder }));
}
