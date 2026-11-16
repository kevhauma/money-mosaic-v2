import { cleanupPatches } from './transfer-cleanup-result';

describe('cleanupPatches (TICKET-SRV-19)', () => {
  it('merges a transaction in both lists into one patch, since patchMany keeps only the last per id', () => {
    const override = { mode: 'shared' as const, jointAccountId: 7 };

    expect(
      cleanupPatches({
        unlinkedTransferIds: [5],
        clearedTransferTransactionIds: [1, 2],
        clearedAttributionOverrides: [
          { id: 2, attributionOverride: override },
          { id: 3, attributionOverride: override },
        ],
      }),
    ).toEqual([
      { id: 1, changes: { transferId: undefined } },
      { id: 2, changes: { transferId: undefined, attributionOverride: override } },
      { id: 3, changes: { attributionOverride: override } },
    ]);
  });
});
