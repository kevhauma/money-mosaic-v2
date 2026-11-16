import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  catchError,
  from,
  of,
  startWith,
  switchMap,
  timer,
  map as rxMap,
  type Observable,
} from 'rxjs';
import { AccountsStore, ImportBatchesStore, type ImportFollowUp } from '@/core/state';
import {
  CsvImportService,
  type CommitImportResult,
  type DuplicateHandling,
  type ParsedRowResult,
} from '@/core/import';
import type { MappingProfile } from '@/core/data-access';
import { ICON_BY_ACCOUNT_TYPE } from '@/feature-accounts';
import { MappingProfilesStore } from './mapping-profiles.store';
import type { PendingAccountDraft, QueuedImportFile } from './import-queue';
import type { ImportMappingResult } from './column-mapping';
import { duplicateAlertStatus, duplicateScanSummary, type DuplicateScanVm } from './duplicate-scan';
import { todayIso } from '@/shared/utils';

// Select → Map+Preview → What changed (TICKET-IMP-18). Map and preview live on one screen (step 2); there is no
// separate preview-only step anymore.
export type WizardStep = 1 | 2 | 3;
type ValidParsedRow = Extract<ParsedRowResult, { valid: true }>;

type ParseInput = { file: File; mappingProfile: Omit<MappingProfile, 'id'> };

/** The duplicate scan's states (TICKET-IMP-14) — `idle` covers "nothing to scan yet"; `error` is a
 * failed scan, which only loses the preview: the commit partitions against the server itself (TICKET-IMP-20). */
type DuplicateScanState =
  | { status: 'idle' }
  | { status: 'scanning' }
  | { status: 'error'; error: string }
  | { status: 'done'; duplicateRows: Set<ParsedRowResult>; newCount: number };
type ParseState =
  | { status: 'idle' }
  | { status: 'parsing' }
  | { status: 'error'; error: string }
  | { status: 'header-mismatch'; missingColumns: string[] }
  | { status: 'done'; rows: ParsedRowResult[]; warnings: string[] };

/** The Next/Confirm button's label and enabled state (TICKET-IMP-11, CR4-1 §1 Option A) — one
 * derivation instead of the template re-deriving disable-conditions and label separately from the
 * same underlying signals. */
export type CtaViewModel = { label: string; disabled: boolean };

/** Which of step 2's mutually-exclusive views is showing (TICKET-IMP-11, CR4-1 §1 Option B):
 * `not-ready` while the current file/account isn't resolved yet, `manual-map` for the guided
 * mapping form, `batch-stopped`/`batch-waiting` for the two states of "mapped under the shared
 * batch mapping". `batch-stopped` covers every reason a batch file can't auto-commit — a header
 * mismatch, a hard parse error, or no valid rows (TICKET-IMP-25) — and offers the hand-off to the
 * manual form; outside batch mode a parse error surfaces via `parseError` inside `manual-map`. */
export type Step2View = 'not-ready' | 'manual-map' | 'batch-stopped' | 'batch-waiting';

// Debounce the reactive re-parse so editing the mapping form doesn't spawn a worker parse per
// keystroke (NFR-PERF-2 — parsing runs in a Web Worker, but rapid re-parses are still wasteful).
const PARSE_DEBOUNCE_MS = 300;

// Never a real id (auto-increment starts at 1) — passed to the map step for a file whose
// account is still a pending draft, so step 2 renders without a persisted account yet (TICKET-IMP-08).
const PENDING_ACCOUNT_PLACEHOLDER_ID = -1;

const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'something went wrong';

/** What a failed post-commit step left undone, and how to finish it by hand (TICKET-IMP-21). */
const FOLLOW_UP_FAILURE: Record<ImportFollowUp, string> = {
  rules: "the rules couldn't run (use Re-run rules on the Rules page)",
  'co-owner tagging':
    "partner contributions couldn't be tagged (set their category on the Transactions page)",
  'auto-link': "transfers couldn't be linked (use Re-run auto-linking on the Transactions page)",
};

const followUpWarning = (
  fileName: string,
  rowCount: number,
  failed: readonly ImportFollowUp[],
): string | null =>
  failed.length === 0
    ? null
    : `Imported ${rowCount} row${rowCount === 1 ? '' : 's'} from ${fileName}, but ${failed
        .map((step) => FOLLOW_UP_FAILURE[step])
        .join(', and ')}.`;

/**
 * A new account's opening balance seeds from the chronologically-first parsed row that carries a
 * running-balance value (TICKET-IMP-08) — `undefined` for any row means that file's mapping didn't
 * include a balance column, or that particular row's balance cell was blank/unparseable.
 */
type OpeningBalanceSeed = { amount: number; date: string };

const earliestBalanceSeed = (rows: ValidParsedRow[]): OpeningBalanceSeed | null => {
  let earliest: ValidParsedRow | null = null;
  for (const row of rows) {
    if (row.balance === undefined) continue;
    if (!earliest || row.transaction.bookingDate < earliest.transaction.bookingDate) {
      earliest = row;
    }
  }
  return earliest ? { amount: earliest.balance!, date: earliest.transaction.bookingDate } : null;
};

/**
 * Owns the import wizard's whole session — step, queue, per-file mapping/parse state, batch
 * mapping, and commit orchestration — as one single-writer class instead of ~10 component signals,
 * an ambient `effect()`, and a non-reactive guard field (TICKET-IMP-11, CR4-2 Option A). Not
 * `providedIn: 'root'`: `ImportWizardComponent` provides it in its own `@Component.providers`, so a
 * fresh session is created and torn down with each mount of the `/import` route — no explicit
 * `reset()`-on-navigate discipline needed, though `startNewImport()` still resets it in place for
 * the in-page "Import more files" action once the wizard reaches What changed.
 */
@Injectable()
export class ImportWizardSession {
  private readonly accountsStore = inject(AccountsStore);
  private readonly mappingProfilesStore = inject(MappingProfilesStore);
  private readonly importBatchesStore = inject(ImportBatchesStore);
  private readonly csvImportService = inject(CsvImportService);

  readonly step = signal<WizardStep>(1);
  readonly queue = signal<QueuedImportFile[]>([]);
  /** Not-yet-persisted accounts created inline from step 1 (TICKET-IMP-08); resolved into real accounts at commit time. */
  readonly pendingDrafts = signal<PendingAccountDraft[]>([]);
  readonly currentFileIndex = signal(0);
  readonly mapResult = signal<ImportMappingResult | null>(null);
  readonly commitResults = signal<CommitImportResult[]>([]);

  readonly committing = signal(false);
  /** Set when a file's commit fails — creating its pending account (TICKET-IMP-08) or the import
   * itself (TICKET-IMP-19) — naming the step; that file does not proceed. */
  readonly commitError = signal<string | null>(null);
  /** Set when remembering a file's mapping fails; the import went ahead without it (TICKET-IMP-19). */
  readonly mappingNotSaved = signal<string | null>(null);
  /** One per file whose rows were saved but whose rules, tagging or auto-link failed — the import
   * still succeeded and the wizard moved on (TICKET-IMP-21). */
  readonly followUpWarnings = signal<string[]>([]);

  // Batch mapping (TICKET-IMP-02): once a mapping is applied to "the rest of the batch",
  // `batchMapping` holds the shared column mapping and every later file's `mapResult` is derived
  // from it instead of going through the manual map form. `manualOverrideActive` opts a single
  // file back into the manual form — the hand-off point for a file whose headers don't match the
  // shared mapping (TICKET-IMP-03's header-mismatch check surfaces that exact case).
  readonly batchMapping = signal<Omit<MappingProfile, 'id'> | null>(null);
  readonly manualOverrideActive = signal(false);
  readonly applyToRemaining = signal(false);

  /**
   * What to do with rows the app already has (TICKET-IMP-14). `skip` by default — that is what
   * every import did before this was a choice, and it is the answer that cannot double-count money.
   * Reset per file, so an override on one file is not silently inherited by the next.
   */
  readonly duplicateHandling = signal<DuplicateHandling>('skip');

  readonly totalFiles = computed(() => this.queue().length);
  readonly currentFile = computed<File | null>(
    () => this.queue()[this.currentFileIndex()]?.file ?? null,
  );
  /**
   * The current file's account for step 2's map form — a real id, or the placeholder id while its
   * account is still a pending draft (TICKET-IMP-08; the real id only exists once `resolveAccountId`
   * creates it at commit time, so step 2 can't look up a saved mapping profile for it yet).
   */
  readonly currentAccountId = computed<number | null>(() => {
    const row = this.queue()[this.currentFileIndex()];
    if (!row) return null;
    if (row.accountId !== null) return row.accountId;
    return row.pendingDraftId ? PENDING_ACCOUNT_PLACEHOLDER_ID : null;
  });

  readonly canAdvanceFromStep1 = computed(() => {
    const queue = this.queue();
    if (queue.length === 0) return false;
    const drafts = this.pendingDrafts();
    return queue.every((row) => {
      if (row.accountId !== null) return true;
      if (!row.pendingDraftId) return false;
      const draft = drafts.find((d) => d.id === row.pendingDraftId);
      return !!draft && draft.name.trim().length > 0;
    });
  });

  /** Once any file is in, Back is locked (TICKET-IMP-26): Next restarts at the first queued file, so
   * going back would commit the imported files a second time, as empty duplicate batches. */
  readonly backLocked = computed(() => this.commitResults().length > 0);
  readonly canGoBack = computed(
    () => this.step() === 2 && !this.committing() && !this.backLocked(),
  );

  readonly showManualMapStep = computed(() => !this.batchMapping() || this.manualOverrideActive());
  readonly remainingFilesCount = computed(() => this.totalFiles() - this.currentFileIndex() - 1);
  readonly canOfferApplyToRemaining = computed(
    () =>
      this.remainingFilesCount() > 0 &&
      !!this.mapResult() &&
      !this.parseError() &&
      !this.headerMismatchMessage(),
  );

  // Live preview: whenever the mapping is valid, re-parse the current file after a short debounce;
  // while it's invalid (or step 2 isn't active), the pipeline goes idle and step 2 shows a neutral
  // placeholder instead of stale rows. `switchMap` supersedes any in-flight debounce/parse the moment
  // `parseInput` changes again, so a late-resolving worker result from a superseded input is dropped —
  // the worker itself isn't cancellable, but its late message is simply never subscribed to anymore.
  private readonly parseInput = computed<ParseInput | null>(() => {
    const file = this.currentFile();
    const mapResult = this.mapResult();
    if (this.step() !== 2 || !file || !mapResult) return null;
    return { file, mappingProfile: mapResult.mappingProfile };
  });

  private readonly parseState = toSignal(
    toObservable(this.parseInput).pipe(
      switchMap((input): Observable<ParseState> => {
        if (!input) return of<ParseState>({ status: 'idle' });
        return timer(PARSE_DEBOUNCE_MS).pipe(
          switchMap(() => from(this.csvImportService.parse(input.file, input.mappingProfile))),
          rxMap((response): ParseState => {
            if ('error' in response) return { status: 'error', error: response.error };
            if ('headerMismatch' in response) {
              return { status: 'header-mismatch', missingColumns: response.missingColumns };
            }
            return { status: 'done', rows: response.rows, warnings: response.warnings };
          }),
          // Inside the inner stream, so a rejected parse (worker error, unreadable file) becomes a
          // state and the outer stream stays alive for the next input (TICKET-IMP-20).
          catchError((error: unknown) =>
            of<ParseState>({ status: 'error', error: reasonOf(error) }),
          ),
          // The debounce window itself counts as "parsing" so the confirm action stays disabled
          // (a fast click can't commit stale/empty rows) between the mapping turning valid and the
          // worker parse resolving.
          startWith<ParseState>({ status: 'parsing' }),
        );
      }),
    ),
    { initialValue: { status: 'idle' } },
  );

  readonly parsing = computed(() => this.parseState().status === 'parsing');
  readonly parsedRows = computed<ParsedRowResult[]>(() => {
    const state = this.parseState();
    return state.status === 'done' ? state.rows : [];
  });
  readonly parseError = computed(() => {
    const state = this.parseState();
    return state.status === 'error' ? state.error : null;
  });
  // Structural mismatch between the mapping and this file's headers (e.g. wrong bank preset
  // applied) — kept distinct from `parseError` (a hard parse failure) so the message can name the
  // file and the missing column(s), per TICKET-IMP-03.
  readonly headerMismatchMessage = computed(() => {
    const state = this.parseState();
    if (state.status !== 'header-mismatch') return null;
    const fileName = this.currentFile()?.name ?? 'this file';
    const columns = state.missingColumns.map((column) => `"${column}"`).join(', ');
    const noun = state.missingColumns.length === 1 ? 'column' : 'columns';
    return `Expected ${noun} ${columns} not found in ${fileName}.`;
  });
  /** Why a file under the batch mapping won't auto-commit, or `null` while it's parsing or about to
   * (TICKET-IMP-25) — mirrors the auto-commit effect's condition, so the wait card never promises an
   * import that won't happen. */
  readonly batchStopMessage = computed(() => {
    const state = this.parseState();
    const fileName = this.currentFile()?.name ?? 'this file';
    if (state.status === 'error') return `${fileName} could not be parsed: ${state.error}`;
    if (state.status === 'done' && !state.rows.some((row) => row.valid)) {
      return `No rows in ${fileName} could be read with the batch mapping.`;
    }
    return this.headerMismatchMessage();
  });
  readonly parseWarnings = computed(() => {
    const state = this.parseState();
    return state.status === 'done' ? state.warnings : [];
  });

  /**
   * What the account already has among the rows just parsed (TICKET-IMP-14), scanned off the same
   * `parsedRows()` the preview table renders — so the rows it reports back are the very objects the
   * table shows and can be marked by identity, with no second notion of sameness anywhere.
   *
   * Rides the parse pipeline rather than duplicating its debounce: `parsedRows()` only changes once
   * a parse settles, so this fires once per settled parse.
   *
   * RxJS for a single Promise looks like overkill against this repo's "streams only at inherently
   * stream-based boundaries" rule, and the two operators are the whole justification: `switchMap`
   * drops a superseded scan's late result the way the parse pipeline drops a superseded parse, and
   * `startWith` makes "scanning" a state the UI can render rather than a gap. Same caveat as the
   * parse pipeline, and worth repeating: `switchMap` does not cancel the request, it only stops
   * anyone listening to it.
   */
  private readonly duplicateScanInput = computed<{
    accountId: number;
    rows: ValidParsedRow[];
  } | null>(() => {
    const accountId = this.currentAccountId();
    if (this.step() !== 2 || accountId === null) return null;
    const rows = this.parsedRows().filter((row): row is ValidParsedRow => row.valid);
    if (rows.length === 0) return null;
    return { accountId, rows };
  });

  private readonly duplicateScanState = toSignal(
    toObservable(this.duplicateScanInput).pipe(
      switchMap((input): Observable<DuplicateScanState> => {
        if (!input) return of<DuplicateScanState>({ status: 'idle' });
        return from(this.importBatchesStore.previewImport(input.accountId, input.rows)).pipe(
          rxMap((preview): DuplicateScanState => ({
            status: 'done',
            duplicateRows: new Set<ParsedRowResult>(preview.duplicateRows),
            newCount: preview.newRows.length,
          })),
          catchError((error: unknown) =>
            of<DuplicateScanState>({ status: 'error', error: reasonOf(error) }),
          ),
          startWith<DuplicateScanState>({ status: 'scanning' }),
        );
      }),
    ),
    { initialValue: { status: 'idle' } },
  );

  /**
   * The whole scan as one view-model (TICKET-IMP-14) — the map step binds this single input rather
   * than six, and `duplicateCount` is derived once here instead of in each consumer.
   */
  readonly duplicateScan = computed<DuplicateScanVm>(() => {
    const state = this.duplicateScanState();
    const rows = state.status === 'done' ? state.duplicateRows : new Set<ParsedRowResult>();
    const newCount = state.status === 'done' ? state.newCount : 0;
    const duplicateCount = rows.size;
    return {
      rows,
      newCount,
      duplicateCount,
      known: state.status === 'done',
      scanning: state.status === 'scanning',
      error: state.status === 'error' ? state.error : null,
      summary:
        state.status === 'done'
          ? duplicateScanSummary(newCount, duplicateCount, this.duplicateHandling())
          : null,
      alertStatus: duplicateAlertStatus(duplicateCount),
    };
  });

  /** The Next/Confirm button's label + disabled state (TICKET-IMP-11, CR4-1 §1 Option A) — the
   * template binds both fields instead of re-deriving them from the same underlying signals twice. */
  readonly ctaViewModel = computed<CtaViewModel>(() => {
    if (this.step() === 1) {
      return { label: 'Next', disabled: !this.canAdvanceFromStep1() };
    }
    if (this.step() === 3) {
      return { label: '', disabled: true }; // step 3 renders no CTA button at all
    }
    const disabled =
      !this.mapResult() ||
      this.parsing() ||
      this.committing() ||
      !!this.parseError() ||
      !!this.headerMismatchMessage();
    const label = this.committing()
      ? 'Importing…'
      : this.parsing()
        ? 'Parsing…'
        : this.currentFileIndex() + 1 < this.totalFiles()
          ? 'Confirm & continue'
          : 'Confirm import';
    return { label, disabled };
  });

  /** Which of step 2's three mutually-exclusive views is showing (TICKET-IMP-11, CR4-1 §1 Option B)
   * — collapses the four-level `@if` nesting the template used to re-derive this from independently. */
  readonly step2View = computed<Step2View>(() => {
    if (!this.currentFile() || !this.currentAccountId()) return 'not-ready';
    if (this.showManualMapStep()) return 'manual-map';
    return this.batchStopMessage() ? 'batch-stopped' : 'batch-waiting';
  });

  // Tracks which file index has already been auto-committed, so the effect below doesn't re-fire
  // and double-commit when an unrelated dependency (e.g. `committing`) changes while parseState is
  // still 'done' for the same file. A plain field, not a signal — writing it isn't meant to be
  // reactive, only to guard re-entrancy (mirrors `detectedFile` in ImportMapStepComponent).
  private autoCommittedFileIndex: number | null = null;

  constructor() {
    // Batch auto-advance (TICKET-IMP-02): once a shared mapping is applied, a file that parses
    // cleanly under it commits itself — no click needed. A header mismatch, a hard parse error or a
    // parse with no valid rows (each shown via `batchStopMessage`), or a manual override (which drops
    // back to the reviewed manual-map flow), pauses this and waits for the user; a parse with some
    // malformed rows still auto-commits (FR-IMP-8 already lets valid rows proceed when some are bad).
    effect(() => {
      const state = this.parseState();
      const index = this.currentFileIndex();
      const batchActive =
        this.step() === 2 && !!this.batchMapping() && !this.manualOverrideActive();
      if (!batchActive || this.committing() || this.autoCommittedFileIndex === index) return;
      if (state.status === 'done' && state.rows.some((row) => row.valid)) {
        this.autoCommittedFileIndex = index;
        void this.runCommit();
      }
    });
  }

  async goNext(): Promise<void> {
    switch (this.step()) {
      case 1:
        if (!this.canAdvanceFromStep1()) return;
        this.currentFileIndex.set(0);
        this.step.set(2);
        return;
      case 2:
        await this.runCommit();
        return;
    }
  }

  goBack(): void {
    if (this.canGoBack()) this.step.set(1);
  }

  /**
   * Persists a queued file's pending account draft the first time any file linked to it is
   * committed — the owner and every file linked to the same draft all resolve to that one real
   * `Account.id` from then on (TICKET-IMP-08). A no-op returning the existing id for a file that
   * already has a real account.
   */
  private async resolveAccountId(
    row: QueuedImportFile,
    openingBalanceSeed: OpeningBalanceSeed | null,
  ): Promise<number | null> {
    if (row.accountId !== null) return row.accountId;
    if (!row.pendingDraftId) return null;

    const draft = this.pendingDrafts().find((d) => d.id === row.pendingDraftId);
    if (!draft) return null;

    const created = await this.accountsStore.addAccount({
      name: draft.name,
      type: draft.type,
      iban: draft.iban || undefined,
      currency: 'EUR',
      openingBalance: openingBalanceSeed?.amount ?? 0,
      openingBalanceDate: openingBalanceSeed?.date ?? todayIso(),
      color: '#7F77DD',
      icon: ICON_BY_ACCOUNT_TYPE[draft.type],
      archived: false,
    });

    this.queue.update((rows) =>
      rows.map((r) =>
        r.pendingDraftId === draft.id ? { ...r, accountId: created.id!, pendingDraftId: null } : r,
      ),
    );
    this.pendingDrafts.update((drafts) => drafts.filter((d) => d.id !== draft.id));

    return created.id!;
  }

  private async runCommit(): Promise<void> {
    // Single-writer guard (TICKET-IMP-11): a manual `goNext()` double-click races the UI's own
    // `disabled` binding, which only takes effect on the next render — this makes "one commit in
    // flight at a time" a property of the session itself, not just the auto-commit effect's
    // `autoCommittedFileIndex` guard (which only covers the *auto*-advance path).
    if (this.committing()) return;

    const queuedRow = this.queue()[this.currentFileIndex()];
    const file = this.currentFile();
    const mapResult = this.mapResult();
    if (!queuedRow || !file || !mapResult) return;

    // Set synchronously, before the first `await` below, so a second concurrent call's guard
    // check above actually observes it — `committing` now covers account resolution too, not just
    // the transactional commit that follows it (a harmless widening: the Confirm button already
    // reads this same signal to show "Importing…" and disable itself for the whole operation).
    this.committing.set(true);
    this.commitError.set(null);
    const validRows = this.parsedRows().filter((row): row is ValidParsedRow => row.valid);

    try {
      let accountId: number | null;
      try {
        accountId = await this.resolveAccountId(queuedRow, earliestBalanceSeed(validRows));
      } catch {
        this.commitError.set(
          `Couldn't create the new account for ${file.name} — nothing was imported for it.`,
        );
        return;
      }
      if (accountId === null) return;

      // Only persist the mapping when the user asked to remember it (defaultAccountId is set), and
      // upsert so repeated imports for the same bank+account don't leave near-duplicate rows (CR-1.6).
      // A file whose account was still a pending draft up to this point mapped under the placeholder
      // id (TICKET-IMP-08) — rewrite it to the just-resolved real id before saving.
      const profile =
        mapResult.mappingProfile.defaultAccountId != null
          ? { ...mapResult.mappingProfile, defaultAccountId: accountId }
          : mapResult.mappingProfile;
      const savedProfile =
        profile.defaultAccountId != null
          ? await this.rememberMapping(profile, file.name)
          : undefined;

      let result: CommitImportResult & { failedFollowUps: ImportFollowUp[] };
      try {
        result = await this.importBatchesStore.commitImport({
          accountId,
          fileName: file.name,
          mappingProfileId: savedProfile?.id,
          totalRowsRead: this.parsedRows().length,
          validRows,
          duplicateHandling: this.duplicateHandling(),
        });
      } catch (error) {
        this.commitError.set(
          `Couldn't import ${file.name}: ${error instanceof Error ? error.message : 'the server refused it'}.`,
        );
        return;
      }

      this.commitResults.update((results) => [...results, result]);
      const warning = followUpWarning(
        file.name,
        result.addedTransactions.length,
        result.failedFollowUps,
      );
      if (warning) this.followUpWarnings.update((warnings) => [...warnings, warning]);

      if (this.applyToRemaining()) {
        // Column mapping only — strip the account/bank-detection metadata (`defaultAccountId`,
        // `headerSignature`) so applying it to later files doesn't upsert a saved profile for
        // whatever account those files happen to be linked to.
        this.batchMapping.set({
          name: profile.name,
          bankPreset: profile.bankPreset,
          delimiter: profile.delimiter,
          decimalSeparator: profile.decimalSeparator,
          dateFormat: profile.dateFormat,
          encoding: profile.encoding,
          headerRows: profile.headerRows,
          signConvention: profile.signConvention,
          columns: profile.columns,
        });
      }

      const nextIndex = this.currentFileIndex() + 1;
      if (nextIndex < this.queue().length) {
        this.currentFileIndex.set(nextIndex);
        this.manualOverrideActive.set(false);
        this.applyToRemaining.set(false);
        // Per file, never inherited: the next export is a different question (TICKET-IMP-14). It is
        // also what makes the multi-file case work — the file just committed is in the database by
        // now, so the next file's scan counts overlap with it as well as with older data.
        this.duplicateHandling.set('skip');
        const batch = this.batchMapping();
        this.mapResult.set(batch ? { mappingProfile: batch } : null);
      } else {
        this.step.set(3);
      }
    } finally {
      this.committing.set(false);
    }
  }

  /** Remembering a mapping is a convenience, so its failure never cancels the import (TICKET-IMP-19). */
  private async rememberMapping(
    profile: Omit<MappingProfile, 'id'>,
    fileName: string,
  ): Promise<MappingProfile | undefined> {
    try {
      return await this.mappingProfilesStore.upsertRemembered(profile);
    } catch {
      this.mappingNotSaved.set(
        `Couldn't remember the mapping for ${fileName} — the import went ahead without it.`,
      );
      return undefined;
    }
  }

  mapFileIndividually(): void {
    this.manualOverrideActive.set(true);
    this.mapResult.set(null);
  }

  async onUndo(result: CommitImportResult): Promise<void> {
    await this.importBatchesStore.undoImport(result.batch);
    this.commitResults.update((results) => results.filter((r) => r !== result));
  }

  /** Resets every session field back to its initial value — the in-page "start a new import"
   * action once the wizard reaches What changed. Navigating away and back to `/import` doesn't need
   * this: a fresh `ImportWizardSession` is created per mount since it's provided on the component,
   * not `providedIn: 'root'`. */
  startNewImport(): void {
    this.step.set(1);
    this.queue.set([]);
    this.pendingDrafts.set([]);
    this.currentFileIndex.set(0);
    this.mapResult.set(null);
    this.commitResults.set([]);
    this.batchMapping.set(null);
    this.manualOverrideActive.set(false);
    this.applyToRemaining.set(false);
    this.duplicateHandling.set('skip');
    this.commitError.set(null);
    this.mappingNotSaved.set(null);
    this.followUpWarnings.set([]);
  }
}
