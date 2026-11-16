import { compareBySortOrder, computeReorderUpdates, nextSortOrder } from './sortable';

describe('compareBySortOrder', () => {
  it('sorts ascending by sortOrder when both entities have one', () => {
    const list = [
      { id: 1, sortOrder: 2 },
      { id: 2, sortOrder: 1 },
      { id: 3, sortOrder: 3 },
    ];

    expect([...list].sort(compareBySortOrder).map((item) => item.id)).toEqual([2, 1, 3]);
  });

  it('sorts entities without a sortOrder after every entity that has one', () => {
    const list = [{ id: 1, sortOrder: undefined }, { id: 2, sortOrder: 5 }, { id: 3 }];

    expect([...list].sort(compareBySortOrder).map((item) => item.id)).toEqual([2, 1, 3]);
  });

  it('falls back to stable id order when neither entity has a sortOrder (unaffected legacy data)', () => {
    const list = [{ id: 3 }, { id: 1 }, { id: 2 }];

    expect([...list].sort(compareBySortOrder).map((item) => item.id)).toEqual([1, 2, 3]);
  });
});

describe('computeReorderUpdates', () => {
  it('swaps sortOrder with the previous neighbour on "up"', () => {
    const ordered = [
      { id: 1, sortOrder: 0 },
      { id: 2, sortOrder: 10 },
      { id: 3, sortOrder: 20 },
    ];

    const updates = computeReorderUpdates(ordered, 3, 'up');

    expect(updates).toEqual(
      expect.arrayContaining([
        { id: 3, sortOrder: 10 },
        { id: 2, sortOrder: 20 },
      ]),
    );
    expect(updates).toHaveLength(2);
  });

  it('swaps sortOrder with the next neighbour on "down"', () => {
    const ordered = [
      { id: 1, sortOrder: 0 },
      { id: 2, sortOrder: 10 },
      { id: 3, sortOrder: 20 },
    ];

    const updates = computeReorderUpdates(ordered, 1, 'down');

    expect(updates).toEqual(
      expect.arrayContaining([
        { id: 1, sortOrder: 10 },
        { id: 2, sortOrder: 0 },
      ]),
    );
    expect(updates).toHaveLength(2);
  });

  it('backfills every entity missing a sortOrder to its current position before swapping', () => {
    // Nothing has a sortOrder yet — mirrors the very first reorder on fresh data.
    const ordered = [{ id: 1 }, { id: 2 }, { id: 3 }];

    const updates = computeReorderUpdates(ordered, 2, 'up');

    expect(updates).toEqual(
      expect.arrayContaining([
        { id: 1, sortOrder: 1 },
        { id: 2, sortOrder: 0 },
        { id: 3, sortOrder: 2 },
      ]),
    );
    expect(updates).toHaveLength(3);
  });

  it('returns no updates when moving the first entity up', () => {
    const ordered = [
      { id: 1, sortOrder: 0 },
      { id: 2, sortOrder: 1 },
    ];

    expect(computeReorderUpdates(ordered, 1, 'up')).toEqual([]);
  });

  it('returns no updates when moving the last entity down', () => {
    const ordered = [
      { id: 1, sortOrder: 0 },
      { id: 2, sortOrder: 1 },
    ];

    expect(computeReorderUpdates(ordered, 2, 'down')).toEqual([]);
  });

  it('returns no updates for an id not present in the list', () => {
    const ordered = [
      { id: 1, sortOrder: 0 },
      { id: 2, sortOrder: 1 },
    ];

    expect(computeReorderUpdates(ordered, 99, 'up')).toEqual([]);
  });
});

describe('computeReorderUpdates renumbers tied or colliding orders (TICKET-NG-17)', () => {
  type Item = { id: number; name: string; sortOrder?: number };

  /** Applies the writes and re-sorts, the way a store's sorted computed would. */
  const move = (ordered: Item[], id: number, direction: 'up' | 'down', step?: number): Item[] => {
    const writes = new Map(
      computeReorderUpdates(ordered, id, direction, step).map((u) => [u.id, u.sortOrder]),
    );
    return ordered
      .map((item) => ({ ...item, sortOrder: writes.get(item.id) ?? item.sortOrder }))
      .sort(compareBySortOrder);
  };
  const names = (items: Item[]): string[] => items.map((item) => item.name);

  it('moves a sortOrder-less last item up twice after a delete left C=1, B=2', () => {
    const ordered = [
      { id: 3, name: 'C', sortOrder: 1 },
      { id: 2, name: 'B', sortOrder: 2 },
      { id: 4, name: 'D' },
    ];

    const once = move(ordered, 4, 'up');
    expect(names(once)).toEqual(['C', 'D', 'B']);

    const twice = move(once, 4, 'up');
    expect(names(twice)).toEqual(['D', 'C', 'B']);
  });

  it('puts the lower of two items tied at sortOrder 3 first when it moves up', () => {
    const ordered = [
      { id: 1, name: 'X', sortOrder: 3 },
      { id: 2, name: 'Y', sortOrder: 3 },
    ];

    const updates = computeReorderUpdates(ordered, 2, 'up');

    expect(updates).toEqual(
      expect.arrayContaining([
        { id: 2, sortOrder: 0 },
        { id: 1, sortOrder: 1 },
      ]),
    );
    expect(names(move(ordered, 2, 'up'))).toEqual(['Y', 'X']);
  });

  it('renumbers in steps of `step` and writes only the rows whose value changes', () => {
    const ordered = [
      { id: 1, name: 'A', sortOrder: 0 },
      { id: 2, name: 'B', sortOrder: 10 },
      { id: 3, name: 'C', sortOrder: 10 },
      { id: 4, name: 'D', sortOrder: 30 },
    ];

    // A, C, B, D → 0, 10, 20, 30: A, C and D already hold theirs, so only B is written.
    expect(computeReorderUpdates(ordered, 3, 'up', 10)).toEqual([{ id: 2, sortOrder: 20 }]);
    expect(names(move(ordered, 3, 'up', 10))).toEqual(['A', 'C', 'B', 'D']);
  });

  it('keeps a plain two-row swap for distinct values, without renumbering the rest', () => {
    const ordered = [
      { id: 1, name: 'A', sortOrder: 5 },
      { id: 2, name: 'B', sortOrder: 7 },
      { id: 3, name: 'C', sortOrder: 40 },
    ];

    expect(computeReorderUpdates(ordered, 2, 'down')).toEqual(
      expect.arrayContaining([
        { id: 2, sortOrder: 40 },
        { id: 3, sortOrder: 7 },
      ]),
    );
    expect(computeReorderUpdates(ordered, 2, 'down')).toHaveLength(2);
  });
});

describe('computeReorderUpdates within the visible rows (TICKET-NG-18)', () => {
  type Item = { id: number; name: string; sortOrder?: number; archived?: boolean };
  const active = (item: Item): boolean => !item.archived;

  const move = (ordered: Item[], id: number, direction: 'up' | 'down'): Item[] => {
    const writes = new Map(
      computeReorderUpdates(ordered, id, direction, 1, active).map((u) => [u.id, u.sortOrder]),
    );
    return ordered
      .map((item) => ({ ...item, sortOrder: writes.get(item.id) ?? item.sortOrder }))
      .sort(compareBySortOrder);
  };
  const names = (items: Item[]): string[] => items.map((item) => item.name);

  it('swaps with the nearest visible neighbour; the hidden row keeps its slot between them', () => {
    const ordered = [
      { id: 1, name: 'Food', sortOrder: 0 },
      { id: 2, name: 'Old', sortOrder: 1, archived: true },
      { id: 3, name: 'Fuel', sortOrder: 2 },
    ];

    expect(names(move(ordered, 3, 'up'))).toEqual(['Fuel', 'Old', 'Food']);
    expect(names(move(ordered, 1, 'down'))).toEqual(['Fuel', 'Old', 'Food']);
  });

  it('returns no updates when only hidden rows lie in the direction of the move', () => {
    const ordered = [
      { id: 1, name: 'Old', sortOrder: 0, archived: true },
      { id: 2, name: 'Food', sortOrder: 1 },
      { id: 3, name: 'Older', sortOrder: 2, archived: true },
    ];

    expect(computeReorderUpdates(ordered, 2, 'up', 1, active)).toEqual([]);
    expect(computeReorderUpdates(ordered, 2, 'down', 1, active)).toEqual([]);
  });

  it('renumbers hidden rows too when it renumbers, so none ends up tied with a visible one', () => {
    const ordered = [
      { id: 1, name: 'Food', sortOrder: 4 },
      { id: 2, name: 'Old', sortOrder: 4, archived: true },
      { id: 3, name: 'Fuel', sortOrder: 9 },
    ];

    const moved = move(ordered, 3, 'up');

    expect(names(moved)).toEqual(['Fuel', 'Old', 'Food']);
    expect(moved.map((item) => item.sortOrder)).toEqual([0, 1, 2]);
  });
});

describe('nextSortOrder', () => {
  it('is one past the highest sortOrder, or 0 for an empty or unordered list', () => {
    expect(nextSortOrder([{ sortOrder: 0 }, { sortOrder: 1 }])).toBe(2);
    expect(nextSortOrder([{ sortOrder: 4 }, {}])).toBe(5);
    expect(nextSortOrder([])).toBe(0);
    expect(nextSortOrder([{}])).toBe(0);
  });
});
