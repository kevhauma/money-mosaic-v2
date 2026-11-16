import { signal } from '@angular/core';
import { createSelectionModel } from './selection-model';

describe('createSelectionModel', () => {
  it('starts empty', () => {
    const selection = createSelectionModel<number>();

    expect(selection.count()).toBe(0);
    expect(selection.selectedIds().size).toBe(0);
  });

  it('toggles an id on, then off', () => {
    const selection = createSelectionModel<number>();

    selection.toggle(1);
    expect(selection.selectedIds().has(1)).toBe(true);
    expect(selection.count()).toBe(1);

    selection.toggle(1);
    expect(selection.selectedIds().has(1)).toBe(false);
    expect(selection.count()).toBe(0);
  });

  it('selectAll replaces the selection with exactly the given ids', () => {
    const selection = createSelectionModel<number>();
    selection.toggle(99);

    selection.selectAll([1, 2, 3]);

    expect([...selection.selectedIds()].sort()).toEqual([1, 2, 3]);
    expect(selection.count()).toBe(3);
  });

  it('clear empties the selection', () => {
    const selection = createSelectionModel<number>();
    selection.selectAll([1, 2, 3]);

    selection.clear();

    expect(selection.count()).toBe(0);
  });

  it('allSelected is false for an empty candidate list', () => {
    const selection = createSelectionModel<number>();
    selection.selectAll([1, 2]);

    expect(selection.allSelected([])).toBe(false);
  });

  it('allSelected is true only when every candidate id is selected', () => {
    const selection = createSelectionModel<number>();
    selection.selectAll([1, 2]);

    expect(selection.allSelected([1, 2, 3])).toBe(false);

    selection.selectAll([1, 2, 3]);
    expect(selection.allSelected([1, 2, 3])).toBe(true);
  });

  it('someSelected is the indeterminate case: at least one selected, but not all candidates', () => {
    const selection = createSelectionModel<number>();

    expect(selection.someSelected([1, 2, 3])).toBe(false);

    selection.toggle(1);
    expect(selection.someSelected([1, 2, 3])).toBe(true);

    selection.selectAll([1, 2, 3]);
    expect(selection.someSelected([1, 2, 3])).toBe(false);
  });

  describe('pruneTo (TICKET-TXN-14)', () => {
    it('drops selected ids that leave the source, keeping the ones that stay', () => {
      const visible = signal<number[]>([1, 2, 3]);
      const selection = createSelectionModel<number>({ pruneTo: visible });
      selection.selectAll([1, 2, 3]);

      visible.set([2, 3, 4]);

      expect([...selection.selectedIds()].sort()).toEqual([2, 3]);
      expect(selection.count()).toBe(2);
    });

    it('does not bring a pruned id back when the source reverts', () => {
      const visible = signal<number[]>([1, 2]);
      const selection = createSelectionModel<number>({ pruneTo: visible });
      selection.selectAll([1, 2]);

      visible.set([2]);
      expect(selection.count()).toBe(1);
      visible.set([1, 2]);

      expect([...selection.selectedIds()]).toEqual([2]);
    });

    it('keeps the same set when a source change prunes nothing', () => {
      const visible = signal<number[]>([1, 2]);
      const selection = createSelectionModel<number>({ pruneTo: visible });
      selection.toggle(1);
      const before = selection.selectedIds();

      visible.set([1, 2, 3]);

      expect(selection.selectedIds()).toBe(before);
    });
  });
});
