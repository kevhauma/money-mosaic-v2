import { TestBed } from '@angular/core/testing';
import { vi, type Mock } from 'vitest';
import type { CommitImportResult, ParsedRowResult } from '@/core/import';
import { CsvImportService } from '@/core/import';
import { AccountsStore, ImportBatchesStore } from '@/core/state';
import { MappingProfilesStore } from './mapping-profiles.store';
import { ImportWizardSession } from './import-wizard-session';

const csvFile = (name: string): File => new File(['Date;Desc\n01/01/2026;x'], name);
const validRow = (): ParsedRowResult =>
  ({
    valid: true,
    transaction: { bookingDate: '2026-01-01', amount: 10 },
  }) as unknown as ParsedRowResult;

const invalidRow = (): ParsedRowResult => ({
  rowIndex: 2,
  valid: false,
  rawRow: {},
  errors: ['Unparseable date'],
});

const MAPPING_PROFILE = {
  name: 'Custom mapping',
  delimiter: ';',
  decimalSeparator: ',',
  dateFormat: 'DD/MM/YYYY' as const,
  encoding: 'utf-8' as const,
  headerRows: 1,
  signConvention: 'as-is' as const,
  columns: { date: 'Date', description: 'Desc' },
};
const VALID_RESULT = { mappingProfile: MAPPING_PROFILE };

let session: ImportWizardSession;
let parse: Mock;
let commitImport: Mock;
let previewImport: Mock;

const wait = (ms: number): Promise<void> => new Promise<void>((resolve) => setTimeout(resolve, ms));
const settleParse = (): Promise<void> => wait(350);

const queueRow = (accountId: number) => ({
  file: csvFile('a.csv'),
  accountId,
  autoDetected: false,
  pendingDraftId: null,
  detectedIban: null,
});

const enterStep2WithFile = (accountId: number): void => {
  session.queue.set([queueRow(accountId)]);
  session.currentFileIndex.set(0);
  session.step.set(2);
};

beforeEach(() => {
  parse = vi
    .fn()
    .mockResolvedValue({ headers: ['Date', 'Desc'], rows: [validRow()], warnings: [] });
  previewImport = vi.fn().mockImplementation(async (_accountId: number, rows: unknown[]) => ({
    newRows: rows,
    duplicateRows: [],
  }));
  commitImport = vi.fn().mockImplementation(
    async (input: { accountId: number }): Promise<CommitImportResult> =>
      ({
        batch: { id: input.accountId, accountId: input.accountId },
        addedTransactions: [],
        duplicateCount: 0,
        failedFollowUps: [],
      }) as unknown as CommitImportResult,
  );

  TestBed.configureTestingModule({
    providers: [
      ImportWizardSession,
      { provide: CsvImportService, useValue: { parse } },
      {
        provide: ImportBatchesStore,
        useValue: { commitImport, undoImport: vi.fn(), previewImport },
      },
      { provide: MappingProfilesStore, useValue: { upsertRemembered: vi.fn() } },
      { provide: AccountsStore, useValue: { addAccount: vi.fn() } },
    ],
  });

  session = TestBed.inject(ImportWizardSession);
});

describe('ImportWizardSession: double-advance cannot double-commit (TICKET-IMP-11)', () => {
  it('two concurrent goNext() calls on the same file commit exactly once', async () => {
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();

    await Promise.all([session.goNext(), session.goNext()]);

    expect(commitImport).toHaveBeenCalledTimes(1);
    expect(session.commitResults()).toHaveLength(1);
  });

  it('a goNext() fired while already committing is a no-op', async () => {
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();

    const first = session.goNext();
    expect(session.committing()).toBe(true); // set synchronously, before the first await resolves
    const second = session.goNext(); // must observe committing() already true and bail immediately

    await Promise.all([first, second]);

    expect(commitImport).toHaveBeenCalledTimes(1);
  });
});

describe('ImportWizardSession: startNewImport() clears all session state (TICKET-IMP-11)', () => {
  it('resets every field back to its initial value, including after a commit and mid-batch state', async () => {
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();
    await session.goNext(); // commits the only queued file, advances to step 3

    session.pendingDrafts.set([
      { id: 'draft-1', ownerFile: csvFile('a.csv'), name: 'Fresh', iban: '', type: 'checking' },
    ]);
    session.batchMapping.set(MAPPING_PROFILE);
    session.manualOverrideActive.set(true);
    session.applyToRemaining.set(true);
    session.commitError.set('boom');
    session.mappingNotSaved.set('boom');
    session.followUpWarnings.set(['boom']);

    session.startNewImport();

    expect(session.step()).toBe(1);
    expect(session.queue()).toEqual([]);
    expect(session.pendingDrafts()).toEqual([]);
    expect(session.currentFileIndex()).toBe(0);
    expect(session.mapResult()).toBeNull();
    expect(session.commitResults()).toEqual([]);
    expect(session.batchMapping()).toBeNull();
    expect(session.manualOverrideActive()).toBe(false);
    expect(session.applyToRemaining()).toBe(false);
    expect(session.commitError()).toBeNull();
    expect(session.mappingNotSaved()).toBeNull();
    expect(session.followUpWarnings()).toEqual([]);
  });
});

describe('ImportWizardSession: manual override pauses batch mode (TICKET-IMP-11)', () => {
  it('mapFileIndividually() switches showManualMapStep to true even while a batch mapping is active', () => {
    enterStep2WithFile(22);
    session.batchMapping.set(MAPPING_PROFILE);
    expect(session.showManualMapStep()).toBe(false); // batch mapping active, no override yet
    expect(session.step2View()).toBe('batch-waiting');

    session.mapFileIndividually();

    expect(session.showManualMapStep()).toBe(true);
    expect(session.step2View()).toBe('manual-map');
    expect(session.mapResult()).toBeNull(); // dropped back to the manual form with a clean slate
  });

  it('an overridden file does not auto-commit under the batch mapping, even once it parses cleanly', async () => {
    enterStep2WithFile(22);
    session.batchMapping.set(MAPPING_PROFILE);
    session.mapFileIndividually();

    session.mapResult.set(VALID_RESULT);
    await settleParse();

    expect(commitImport).not.toHaveBeenCalled();
  });
});

/**
 * TICKET-IMP-14 — the wizard scans the parsed rows against the account before the user commits,
 * and relays their choice about the duplicates to the commit. The partition itself is tested in
 * `import.service.spec.ts`; what matters here is that the session asks, reports, and passes on.
 */
describe('ImportWizardSession: duplicate scan and handling (TICKET-IMP-14)', () => {
  it('says nothing about duplicates until the scan has actually run', () => {
    enterStep2WithFile(11);

    expect(session.duplicateScan().known).toBe(false);
    expect(session.duplicateScan().duplicateCount).toBe(0);
    expect(session.duplicateScan().newCount).toBe(0);
  });

  it('reports the counts and the rows themselves once the scan settles', async () => {
    const rows = [validRow(), validRow()];
    parse.mockResolvedValue({ headers: ['Date', 'Desc'], rows, warnings: [] });
    previewImport.mockResolvedValue({ newRows: [rows[1]], duplicateRows: [rows[0]] });

    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();
    await wait(0);

    expect(previewImport).toHaveBeenCalledWith(11, rows);
    expect(session.duplicateScan().known).toBe(true);
    expect(session.duplicateScan().newCount).toBe(1);
    expect(session.duplicateScan().duplicateCount).toBe(1);
    // The sentence follows the choice, so it says what will happen (TICKET-IMP-14).
    expect(session.duplicateScan().summary).toBe(
      '1 row new, 1 already in this account — those will be skipped.',
    );
    // By identity, so the preview table can mark the very rows it is already rendering.
    expect(session.duplicateScan().rows.has(rows[0])).toBe(true);
    expect(session.duplicateScan().rows.has(rows[1])).toBe(false);
  });

  it('commits with skip unless the user says otherwise', async () => {
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();

    await session.goNext();

    expect(commitImport).toHaveBeenCalledWith(
      expect.objectContaining({ duplicateHandling: 'skip' }),
    );
  });

  it('passes import-anyway through to the commit when the user picks it', async () => {
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();
    session.duplicateHandling.set('import');

    await session.goNext();

    expect(commitImport).toHaveBeenCalledWith(
      expect.objectContaining({ duplicateHandling: 'import' }),
    );
  });

  it('resets the choice for the next file, so one override is not inherited', async () => {
    session.queue.set([queueRow(11), queueRow(12)]);
    session.currentFileIndex.set(0);
    session.step.set(2);
    session.mapResult.set(VALID_RESULT);
    await settleParse();
    session.duplicateHandling.set('import');

    await session.goNext();

    expect(session.currentFileIndex()).toBe(1);
    expect(session.duplicateHandling()).toBe('skip');
  });
});

describe('ImportWizardSession: undo from What changed (TICKET-IMP-18)', () => {
  it('undoes that one file and removes only its line', async () => {
    const first = { batch: { id: 1, accountId: 1 } } as unknown as CommitImportResult;
    const second = { batch: { id: 2, accountId: 2 } } as unknown as CommitImportResult;
    session.commitResults.set([first, second]);

    await session.onUndo(first);

    expect(TestBed.inject(ImportBatchesStore).undoImport).toHaveBeenCalledWith(first.batch);
    expect(session.commitResults()).toEqual([second]);
  });
});

describe('ImportWizardSession: remembering the mapping never blocks the import (TICKET-IMP-19)', () => {
  const REMEMBERED = { mappingProfile: { ...MAPPING_PROFILE, defaultAccountId: 11 } };
  const upsertRemembered = (): Mock =>
    TestBed.inject(MappingProfilesStore).upsertRemembered as Mock;

  it('passes the saved mapping id to the commit when remembering succeeds', async () => {
    upsertRemembered().mockResolvedValue({ ...REMEMBERED.mappingProfile, id: 7 });
    enterStep2WithFile(11);
    session.mapResult.set(REMEMBERED);
    await settleParse();

    await session.goNext();

    expect(commitImport).toHaveBeenCalledWith(expect.objectContaining({ mappingProfileId: 7 }));
    expect(session.mappingNotSaved()).toBeNull();
  });

  it('commits without a mapping id, and says so, when remembering fails', async () => {
    upsertRemembered().mockRejectedValue(new Error('Not found'));
    enterStep2WithFile(11);
    session.mapResult.set(REMEMBERED);
    await settleParse();

    await session.goNext();

    expect(commitImport).toHaveBeenCalledWith(
      expect.objectContaining({ mappingProfileId: undefined }),
    );
    expect(session.commitResults()).toHaveLength(1);
    expect(session.mappingNotSaved()).toContain('a.csv');
    expect(session.step()).toBe(3);
  });

  it('names the import step when the commit itself fails, and stays on the file', async () => {
    commitImport.mockRejectedValue(new Error('Not found'));
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();

    await session.goNext();

    expect(session.commitError()).toBe("Couldn't import a.csv: Not found.");
    expect(session.step()).toBe(2);
    expect(session.committing()).toBe(false);
  });
});

/**
 * TICKET-IMP-21 — once the server has saved the rows, a failed follow-up (rules, co-owner tagging,
 * auto-link) is a warning on a successful import, never `commitError`. The store's own half — rows
 * in the store, which step failed — is in `import-batches.store.spec.ts`.
 */
describe('ImportWizardSession: a committed import is never reported as failed (TICKET-IMP-21)', () => {
  const committedWith = (failedFollowUps: string[], rowCount = 2) =>
    commitImport.mockImplementation(async (input: { accountId: number }) => ({
      batch: { id: input.accountId, accountId: input.accountId },
      addedTransactions: Array.from({ length: rowCount }, (_, id) => ({ id })),
      duplicateCount: 0,
      failedFollowUps,
    }));

  it('advances to What changed and warns, naming the step, when the rules failed', async () => {
    committedWith(['rules']);
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();

    await session.goNext();

    expect(session.commitError()).toBeNull();
    expect(session.step()).toBe(3);
    expect(session.commitResults()).toHaveLength(1);
    expect(session.followUpWarnings()).toEqual([
      "Imported 2 rows from a.csv, but the rules couldn't run (use Re-run rules on the Rules page).",
    ]);
  });

  it('names every step that failed in one warning', async () => {
    committedWith(['co-owner tagging', 'auto-link'], 1);
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();

    await session.goNext();

    expect(session.followUpWarnings()).toEqual([
      "Imported 1 row from a.csv, but partner contributions couldn't be tagged (set their category on the Transactions page), and transfers couldn't be linked (use Re-run auto-linking on the Transactions page).",
    ]);
  });

  it('warns nothing when every follow-up ran', async () => {
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();

    await session.goNext();

    expect(session.followUpWarnings()).toEqual([]);
  });

  it('batch auto-advance carries on to the next file after a follow-up failed', async () => {
    committedWith(['rules']);
    session.queue.set([queueRow(11), queueRow(12)]);
    session.currentFileIndex.set(0);
    session.step.set(2);
    session.batchMapping.set(MAPPING_PROFILE);
    session.mapResult.set(VALID_RESULT);

    await settleParse();
    TestBed.tick(); // runs the auto-commit effect for file 1
    await wait(0);
    await settleParse();
    TestBed.tick(); // and again for file 2, which the first commit advanced to
    await wait(0);

    expect(commitImport).toHaveBeenCalledTimes(2);
    expect(session.step()).toBe(3);
    expect(session.commitError()).toBeNull();
    expect(session.followUpWarnings()).toHaveLength(2);
  });
});

/**
 * TICKET-IMP-20 — a rejected parse or duplicate scan becomes a state the page shows, and the
 * pipeline stays alive: the next input still parses and scans, with no reload.
 */
describe('ImportWizardSession: the pipelines survive a failure (TICKET-IMP-20)', () => {
  it('turns a rejected parse into the parse error, then parses the next input', async () => {
    parse.mockRejectedValueOnce(new Error('The file could not be read'));
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();

    expect(session.parseError()).toBe('The file could not be read');
    expect(session.parsedRows()).toEqual([]);
    expect(session.ctaViewModel().disabled).toBe(true);
    expect(session.step2View()).toBe('manual-map');

    session.mapResult.set({ mappingProfile: { ...MAPPING_PROFILE } }); // a mapping edit
    await settleParse();

    expect(session.parseError()).toBeNull();
    expect(session.parsedRows()).toHaveLength(1);
    expect(session.ctaViewModel().disabled).toBe(false);
  });

  it('turns a rejected scan into a scan error that leaves Confirm enabled, then scans the next parse', async () => {
    previewImport.mockRejectedValueOnce(new Error('Http failure response'));
    enterStep2WithFile(11);
    session.mapResult.set(VALID_RESULT);
    await settleParse();
    await wait(0);

    expect(session.duplicateScan().error).toBe('Http failure response');
    expect(session.duplicateScan().known).toBe(false);
    expect(session.duplicateScan().scanning).toBe(false);
    expect(session.parsedRows()).toHaveLength(1);
    expect(session.ctaViewModel().disabled).toBe(false);
    expect(session.step2View()).toBe('manual-map');

    session.mapResult.set({ mappingProfile: { ...MAPPING_PROFILE } });
    await settleParse();
    await wait(0);

    expect(previewImport).toHaveBeenCalledTimes(2);
    expect(session.duplicateScan().error).toBeNull();
    expect(session.duplicateScan().known).toBe(true);
  });

  it('does not auto-commit a batch file whose parse failed', async () => {
    parse.mockRejectedValueOnce(new Error('Worker crashed'));
    enterStep2WithFile(22);
    session.batchMapping.set(MAPPING_PROFILE);
    session.mapResult.set({ mappingProfile: MAPPING_PROFILE });
    await settleParse();

    expect(session.parseError()).toBe('Worker crashed');
    expect(commitImport).not.toHaveBeenCalled();
  });
});

/**
 * TICKET-IMP-25 — a batch file that won't auto-commit says why on the wait card, instead of
 * promising an import that never comes.
 */
describe('ImportWizardSession: a batch file that cannot auto-commit says why (TICKET-IMP-25)', () => {
  const enterBatchFile = async (): Promise<void> => {
    enterStep2WithFile(22);
    session.batchMapping.set(MAPPING_PROFILE);
    session.mapResult.set({ mappingProfile: MAPPING_PROFILE });
    await settleParse();
    TestBed.tick(); // runs the auto-commit effect
    await wait(0);
  };

  it('shows the parse error, naming the file, instead of waiting', async () => {
    parse.mockResolvedValueOnce({ error: 'Unsupported encoding' });
    await enterBatchFile();

    expect(session.step2View()).toBe('batch-stopped');
    expect(session.batchStopMessage()).toBe('a.csv could not be parsed: Unsupported encoding');
    expect(commitImport).not.toHaveBeenCalled();
  });

  it('says no rows could be read, and commits nothing, when every row is invalid', async () => {
    parse.mockResolvedValueOnce({ headers: [], rows: [invalidRow(), invalidRow()], warnings: [] });
    await enterBatchFile();

    expect(session.step2View()).toBe('batch-stopped');
    expect(session.batchStopMessage()).toBe(
      'No rows in a.csv could be read with the batch mapping.',
    );
    expect(commitImport).not.toHaveBeenCalled();
  });

  it('still auto-commits a file with some valid rows (FR-IMP-8)', async () => {
    parse.mockResolvedValueOnce({ headers: [], rows: [validRow(), invalidRow()], warnings: [] });
    await enterBatchFile();

    expect(session.batchStopMessage()).toBeNull();
    expect(commitImport).toHaveBeenCalledTimes(1);
  });

  it('shows the waiting copy while the file is still parsing', () => {
    enterStep2WithFile(22);
    session.batchMapping.set(MAPPING_PROFILE);
    session.mapResult.set({ mappingProfile: MAPPING_PROFILE });

    expect(session.step2View()).toBe('batch-waiting');
  });
});

/**
 * TICKET-IMP-26 — once a file of the batch is committed, Back is locked, so Next can't restart at
 * the first file and commit it again as an empty duplicate batch. Waits poll for the state itself
 * rather than racing the 300ms parse debounce with a fixed timer.
 */
describe('ImportWizardSession: Back after a partial batch never re-commits a file (TICKET-IMP-26)', () => {
  const until = (assertion: () => void): Promise<void> =>
    vi.waitFor(
      () => {
        TestBed.tick(); // runs the auto-commit effect, if one is due
        assertion();
      },
      { timeout: 3000 },
    );

  const enterThreeFileBatch = (): void => {
    session.queue.set(
      ['one.csv', 'two.csv', 'three.csv'].map((name, i) => ({
        ...queueRow(11 + i),
        file: csvFile(name),
      })),
    );
    session.currentFileIndex.set(0);
    session.step.set(2);
    session.mapResult.set(VALID_RESULT);
  };

  const committedFileNames = (): string[] =>
    commitImport.mock.calls.map(([input]) => (input as { fileName: string }).fileName);

  it('manual: commit file 1, Back, Next commits file 2, never file 1 again', async () => {
    enterThreeFileBatch();
    await until(() => expect(session.parsedRows()).toHaveLength(1));
    await session.goNext();
    expect(session.currentFileIndex()).toBe(1);

    expect(session.canGoBack()).toBe(false);
    expect(session.backLocked()).toBe(true);
    session.goBack();
    expect(session.step()).toBe(2);

    session.mapResult.set(VALID_RESULT); // file 2 is mapped by hand, like file 1 was
    await until(() => expect(session.parsedRows()).toHaveLength(1));
    await session.goNext();

    expect(committedFileNames()).toEqual(['one.csv', 'two.csv']);
    expect(session.commitResults()).toHaveLength(2);
  });

  it('batch auto-commit: Back after file 1 is a no-op and each file commits exactly once', async () => {
    enterThreeFileBatch();
    session.batchMapping.set(MAPPING_PROFILE);
    await until(() => expect(commitImport).toHaveBeenCalledTimes(1));

    session.goBack();
    expect(session.step()).toBe(2);

    await until(() => expect(session.step()).toBe(3));
    expect(committedFileNames()).toEqual(['one.csv', 'two.csv', 'three.csv']);
    expect(session.commitResults()).toHaveLength(3);
  });

  it('Back before any commit still returns to step 1 with the mapping kept', () => {
    enterThreeFileBatch();
    expect(session.canGoBack()).toBe(true);

    session.goBack();

    expect(session.step()).toBe(1);
    expect(session.mapResult()).toBe(VALID_RESULT);
    expect(session.canGoBack()).toBe(false); // nothing before step 1
  });
});
